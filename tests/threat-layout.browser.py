"""Read-only visual regression for the real Observatory checkout.

Install: python -m pip install playwright==1.62.0
         python -m playwright install --with-deps chromium webkit
Run:     python tests/threat-layout.browser.py --browser chromium --browser webkit

Screenshots, measurements and Chromium PDF are written to --output.
All browser requests are limited to the temporary loopback HTTP server.
"""
from argparse import ArgumentParser
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SCALE = "#threat-levels .threat-list"
ROW = SCALE + " > div"
REGISTER = json.loads((ROOT / "ai-safety/data/incident-register.json").read_text())
ASSESSMENT_DATE = datetime.fromisoformat(REGISTER["assessedAt"].replace("Z", "+00:00"))
GEOMETRY = """list => {
  const rect = el => {
    const r = el.getBoundingClientRect();
    return {left:r.left, right:r.right, top:r.top, bottom:r.bottom,
            width:r.width, height:r.height, scrollWidth:el.scrollWidth,
            clientWidth:el.clientWidth};
  };
  return {display:getComputedStyle(list).display, box:rect(list),
          panel:rect(list.closest('#threat-levels')),
          rows:[...list.children].map(row => ({
            box:rect(row), tier:row.dataset.tier, display:getComputedStyle(row).display,
            border:getComputedStyle(row).borderTopColor,
            borderStyle:getComputedStyle(row).borderTopStyle,
            breakInside:getComputedStyle(row).breakInside,
            current:row.classList.contains('current'),
            cells:[...row.children].map(rect),
            label:row.querySelector('.tp-current-label')?.textContent || null
          }))};
}"""


class LocalHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def check_geometry(page):
    data = page.locator(SCALE).evaluate(GEOMETRY)
    assert data["display"] == "grid", data
    assert [row["tier"] for row in data["rows"]] == ["5", "4", "3", "2", "1"], data
    panel, listing = data["panel"], data["box"]
    assert listing["left"] >= panel["left"] - 1 and listing["right"] <= panel["right"] + 1, data
    previous = None
    for row in data["rows"]:
        box, cells = row["box"], row["cells"]
        assert row["display"] == "grid" and len(cells) == 3, row
        assert box["left"] >= listing["left"] - 1 and box["right"] <= listing["right"] + 1, row
        if previous:
            assert box["top"] > previous["bottom"], row
        previous = box
        for cell in cells:
            assert cell["width"] > 0 and cell["height"] > 0, row
            assert cell["left"] >= box["left"] - 1 and cell["right"] <= box["right"] + 1, row
            assert cell["top"] >= box["top"] - 1 and cell["bottom"] <= box["bottom"] + 1, row
            assert cell["scrollWidth"] <= cell["clientWidth"] + 1, row
        assert cells[0]["right"] < cells[1]["left"] and cells[1]["right"] < cells[2]["left"], row
    current = [row for row in data["rows"] if row["current"]]
    if current:
        assert len(current) == 1 and current[0]["label"] in {"CURRENT", "LAST VERIFIED"}, data
        assert current[0]["border"] != next(row["border"] for row in data["rows"] if not row["current"]), data
    return data


def ensure_selected(page):
    # For legitimately unavailable future assessments, exercise the CSS state
    # with a DOM-only fixture. Never change the register or scoring.
    page.locator(SCALE).evaluate("""list => {
      if (list.querySelector('.current')) return;
      const row = list.querySelector('[data-tier="3"]');
      row.classList.add('current');
      const marker = document.createElement('em');
      marker.className = 'tp-current-label';
      marker.textContent = 'LAST VERIFIED';
      row.lastElementChild.append(marker);
    }""")


def long_descriptions(page):
    page.locator(ROW + " > span").evaluate_all("""spans => spans.forEach(span => {
      span.prepend(document.createTextNode(
        ('A longer synthetic assessment explanation with word wrapping. ').repeat(4) +
        'UNBROKEN'.repeat(25) + ' '));
    })""")


def run_case(browser, device, origin, output, name, config, *, long=False,
             standalone=False, print_mode=False, static=False):
    context = browser.new_context(**config, java_script_enabled=not static)
    context.route("**/*", lambda route: route.continue_()
                  if route.request.url.startswith(origin + "/") else route.abort())
    page = context.new_page()
    try:
        if not static:
            page.clock.set_fixed_time(ASSESSMENT_DATE)
        page.goto(origin + "/ai-safety/", wait_until="networkidle")
        page.locator(ROW).first.wait_for()
        if not static:
            page.wait_for_function("document.documentElement.dataset.edition !== undefined")
            assert page.locator("#editionStatus").inner_text() != "Cached edition"
        if standalone:
            # Verify rules do not rely on the general stylesheet.
            page.locator('link[rel="stylesheet"][href^="styles.css"]').evaluate("el => el.remove()")
        if print_mode:
            page.emulate_media(media="print")
        data = check_geometry(page)
        ensure_selected(page)
        if long:
            long_descriptions(page)
        data = check_geometry(page)
        selected = next(row for row in data["rows"] if row["current"])
        assert selected["borderStyle"] in {"solid", "dashed"}, selected
        if print_mode:
            assert selected["border"] == "rgb(17, 17, 17)", selected
            assert all(row["breakInside"] == "avoid" for row in data["rows"]), data
        target = page.locator(SCALE)
        target.screenshot(path=str(output / (name + ".png")))
        if not print_mode:
            root = page.locator("#threat-levels .tp-root")
            root.evaluate("el => el.dataset.tpState = 'stale'")
            stale = next(row for row in check_geometry(page)["rows"] if row["current"])
            assert stale["borderStyle"] == "dashed", stale
        if print_mode and browser.browser_type.name == "chromium":
            pdf = page.pdf(path=str(output / (name + ".pdf")), format="A4",
                           print_background=True)
            assert pdf.startswith(b"%PDF-") and len(pdf) > 1000
        return {"case": name, "status": "PASS", "browser": browser.browser_type.name,
                "version": browser.version, "device": device,
                "viewport": page.viewport_size, "measurements": data}
    finally:
        context.close()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--browser", action="append", choices=["chromium", "webkit"])
    parser.add_argument("--output", type=Path, default=ROOT / "artifacts" / "threat-layout")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), partial(LocalHandler, directory=str(ROOT)))
    Thread(target=httpd.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{httpd.server_port}"
    results = []
    try:
        with sync_playwright() as pw:
            for engine in args.browser or ["chromium", "webkit"]:
                browser = None
                try:
                    browser = getattr(pw, engine).launch()
                    mobile = pw.devices["iPhone 13"].copy()
                    mobile.pop("default_browser_type")
                    cases = [
                        ("desktop-1280", "desktop", {"viewport":{"width":1280,"height":900}}, {}),
                        ("breakpoint-851", "desktop", {"viewport":{"width":851,"height":900}}, {}),
                        ("narrow-320", "viewport simulation", {"viewport":{"width":320,"height":740}}, {}),
                        ("narrow-long-320", "viewport simulation", {"viewport":{"width":320,"height":740}}, {"long":True}),
                        ("desktop-long-1280", "desktop", {"viewport":{"width":1280,"height":900}}, {"long":True}),
                        ("component-only-390", "viewport simulation", {"viewport":{"width":390,"height":844}}, {"standalone":True}),
                        ("static-390", "static snapshot", {"viewport":{"width":390,"height":844}}, {"static":True}),
                        ("print-A4", "print media simulation", {"viewport":{"width":794,"height":1123}}, {"print_mode":True}),
                        ("iphone13-390", "iPhone 13 emulation, not physical Safari", mobile, {}),
                    ]
                    for label, device, config, options in cases:
                        case = f"{engine}-{label}"
                        try:
                            result = run_case(browser, device, origin, args.output, case, config, **options)
                        except Exception as exc:
                            result = {"case":case, "status":"FAIL", "error":str(exc)}
                        print(json.dumps({k:v for k,v in result.items() if k != "measurements"}), flush=True)
                        results.append(result)
                except Exception as exc:
                    result = {"case":engine+"-launch", "status":"BLOCKED", "error":str(exc)}
                    print(json.dumps(result), flush=True)
                    results.append(result)
                finally:
                    if browser:
                        browser.close()
    finally:
        httpd.shutdown()
        (args.output / "results.json").write_text(json.dumps(results, indent=2) + "\n")
    return 0 if results and all(row["status"] == "PASS" for row in results) else 1


if __name__ == "__main__":
    sys.exit(main())
