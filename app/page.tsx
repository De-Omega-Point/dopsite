import ParticleField from "./ParticleField";

const AI_SAFETY_URL = "https://de-omega-point.com/ai-safety/";
const AI_ASSURANCE_URL = "/ai-assurance/";

const projects = [
  {
    index: "01",
    label: "AI safety",
    title: "AI under human control.",
    copy: "We track AI incidents and help teams assess what their agents can access, change or do without approval.",
  },
  {
    index: "02",
    label: "Space",
    title: "When contact is lost.",
    copy: "If a spacecraft loses contact with Earth, which decisions can it safely make and which should wait for the crew or ground team?",
  },
  {
    index: "03",
    label: "Defence",
    title: "When an alert is wrong.",
    copy: "How can defence personnel check an AI warning against independent evidence before acting on it?",
  },
];

export default function Home() {
  return (
    <main>
      <ParticleField />
      <header className="site-header">
        <a className="brand" href="#top" aria-label="De-Omega-Point home">
          <span className="brand-mark" aria-hidden="true">
            <img src="/assets/de-omega-point-emblem-v2.png" alt="" />
          </span>
          <span>De-Omega-Point</span>
        </a>
        <nav aria-label="Primary navigation">
          <span className="nav-intelligence">
            <a href={AI_SAFETY_URL} aria-label="AI Safety Observatory, published editions">
              AI Safety <span className="nav-live">News</span>
            </a>
          </span>
          <a href="/de4humanity/">De4Humanity</a><a href="/de-movement/">De-Movement</a>
          <a href="/bridging-light/">Bridging-Light</a>
          <a href="/lightbridge/">BL-Game</a>
          <a href="#mission">Mission</a>
          <a href="https://de-omega-point.com/apps/">Portal</a>
          <a href="#systems">Systems</a>
          <a href="#quantum">Quantum</a>
        </nav>
        <div className="header-actions">
          <span className="mobile-intelligence-links">
            <a className="mobile-safety-link" href="/de4humanity/">De4Humanity</a><a className="mobile-safety-link" href="/de-movement/">De-Movement</a>
            <a className="mobile-safety-link" href="/bridging-light/">Bridging-Light</a>
            <a className="mobile-safety-link" href="/lightbridge/">BL-Game</a>
            <a className="mobile-safety-link" href={AI_SAFETY_URL}>
              AI Safety <span>News</span>
            </a>
          </span>
        </div>
      </header>

      <section className="hero" id="top" aria-labelledby="hero-title">
        <div className="hero-backdrop" aria-hidden="true" />
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-copy">
          <p className="eyebrow"><span /> Adelaide · Australia</p>
          <h1 id="hero-title">AI safety,<br/><em>space &amp; defence.</em></h1>
          <p className="hero-intro">
            De-Omega-Point is an Australian AI safety, space and defence company. We investigate how people can verify, challenge and stop decisions made by autonomous systems.
          </p>
          <div className="hero-actions"><a className="button primary" href="#systems">Explore our focus ↓</a> <a className="text-link" href="/ai-safety/">AI Safety Observatory ↗</a></div>
        </div>
        <div className="hero-status" aria-label="Company focus">
          <span>Adelaide, Earth</span>
          <span className="signal">Signal active</span>
          <span>34.9285° S</span>
        </div>
        <p className="scroll-cue" aria-hidden="true">Scroll to initialise <span>↓</span></p>
      </section>

      <section className="flagship section-shell" aria-labelledby="flagship-title">
        <figure>
          <div className="flagship-image">
            <img
              src="/assets/de-omega-point-flagship.jpeg"
              alt="The De-Omega-Point flagship travelling through deep space"
              width="1536"
              height="1024"
            />
          </div>
          <figcaption>
            <div>
              <p className="kicker">The flagship / Human value in motion</p>
              <h2 id="flagship-title">Engineering humanity forward.</h2>
            </div>
            <p>
              Our flagship imagines a future in which people can trust the systems they take into space. That trust begins with knowing what a machine can do and when a person can take control.
            </p>
          </figcaption>
        </figure>
      </section>

      <section className="safety-entry section-shell" aria-labelledby="bridge-entry-title"><a className="safety-entry-visual" href="/bridging-light/" aria-label="Explore the Bridging-Light project"><img src="/assets/bridging-light-logo.jpeg" alt="Official Bridging Light project logo" width="1254" height="1254" loading="lazy" style={{width:"100%",height:"auto",objectFit:"contain"}}/></a><div className="safety-entry-copy"><p className="kicker">Bridging-Light / Research initiative</p><h2 id="bridge-entry-title">A spark of curiosity.<br/><span>A bridge to possibility.</span></h2><p>Bridging-Light explores how light interacts with matter and whether those interactions could help form structures. Follow the research or play the puzzle game it inspired.</p><a className="button primary" href="/bridging-light/">Explore Bridging-Light ↗</a><p><a className="text-link" href="/lightbridge/">Play BL-Game →</a></p></div></section>
      <section className="safety-entry section-shell" aria-labelledby="safety-entry-title">
        <a
          className="safety-entry-visual"
          href={AI_SAFETY_URL}
          aria-label="Open the De-Omega-Point AI Safety Observatory"
        >
          <span className="safety-entry-status"><i aria-hidden="true" /> Published intelligence</span>
          <img
            src="/assets/de-omega-point-emblem-v2.png"
            alt="De-Omega-Point Omega and human intelligence emblem"
            width="967"
            height="876"
          />
          <span className="safety-entry-open" aria-hidden="true">Open observatory ↗</span>
        </a>
        <div className="safety-entry-copy">
          <p className="kicker">AI safety / Public intelligence</p>
          <h2 id="safety-entry-title">The signal,<br /><span>not the spectacle.</span></h2>
          <p>
            Read what happened in reported AI incidents, what the evidence shows and where people could intervene. Follow each assessment back to its sources.
          </p>
          <ul aria-label="AI Safety Observatory features">
            <li>Clickable threat dashboard</li>
            <li>News-style public report</li>
            <li>Dated editions</li>
          </ul>
          <div className="hero-actions">
            <a className="button primary" href={AI_SAFETY_URL}>
              Open AI Safety Observatory <span aria-hidden="true">↗</span>
            </a>
            <a className="button" href={AI_ASSURANCE_URL}>
              Run Agent Exposure Check <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </section>

      <section className="store" id="store" aria-labelledby="store-title">
        <div className="store-heading section-shell">
          <div><p className="kicker">De‑Omega‑Point Portal</p><h2 id="store-title">Apps &amp; Digital Products</h2></div>
          <p>Explore our apps and games, and see which projects are still in development.</p>
        </div>
        <p className="store-note section-shell"><a className="button primary" href="https://de-omega-point.com/apps/">Explore the Portal <span aria-hidden="true">↗</span></a></p>
      </section>

      <section className="visibility-callout section-shell" aria-labelledby="visibility-title">
        <div className="commerce-copy">
          <div className="commerce-label">
            <span className="commerce-signal" aria-hidden="true" />
            <strong>AI AGENTS</strong>
            <span>Free exposure check</span>
          </div>
          <h2 id="visibility-title">Who can stop <em>your AI agent?</em></h2>
          <p className="commerce-lede">Answer 12 questions about one AI agent. Get an initial view of its permissions and the controls you can improve. This self-check cannot verify your system. <a href="/ai-assurance/"><u>See how it works</u></a>.</p>
          <ul className="commerce-benefits" aria-label="Agent exposure topics">
            <li><span>01</span>Agent permissions</li>
            <li><span>02</span>Human approval</li>
            <li><span>03</span>Incident readiness</li>
          </ul>
          <div className="commerce-actions">
            <a className="button primary" href="/ai-assurance/#assessment">Start free check ↗</a><a className="text-link" href="/ai-assurance/#sprint">Assurance Sprint ↗</a>
          </div>
        </div>

        <div className="commerce-console" aria-label="Four questions about agent safety">
          <div className="commerce-console-head">
            <span>Agent checklist</span>
            <strong><i aria-hidden="true" /> Self-check</strong>
          </div>
          <div className="commerce-orbit" aria-hidden="true">
            <span>4</span>
            <small>questions</small>
          </div>
          <ol className="commerce-scan-list">
            <li><span>01</span><div><strong>Access</strong><small>What data can it read?</small></div></li>
            <li><span>02</span><div><strong>Authority</strong><small>What can it change?</small></div></li>
            <li><span>03</span><div><strong>Oversight</strong><small>Who can stop it in time?</small></div></li>
            <li><span>04</span><div><strong>Recovery</strong><small>Can you undo its actions?</small></div></li>
          </ol>
          <div className="commerce-console-foot"><span>Free self-check</span><strong>No sign-up</strong></div>
        </div>
      </section>

      <section className="mission section-shell" id="mission" aria-labelledby="mission-title">
        <div className="section-index">00 / Mission</div>
        <div className="mission-main">
          <p className="kicker">The Omega directive</p>
          <h2 id="mission-title">
            Intelligence should not diminish humanity.<br />
            <span>It should help us become more human.</span>
          </h2>
          <div className="mission-copy">
            <p>
              Our mission is to protect human agency as machines take on more responsibility. In space and defence, that means asking who remains in control when a system faces uncertainty.
            </p>
            <p>
              Can a person understand the decision, challenge it and intervene before it takes effect?
            </p>
          </div>
        </div>
      </section>

      <section className="systems" id="systems" aria-labelledby="systems-title">
        <div className="systems-heading section-shell">
          <div>
            <p className="kicker">Three areas of focus</p>
            <h2 id="systems-title">One mission.<br/>Three fields.</h2>
          </div>
          <p className="systems-lede">
            Our AI safety work starts with human control. These are the questions we want to pursue in space and defence.
          </p>
        </div>
        <div className="project-grid">
          {projects.map((project) => (
            <article className="project-card" key={project.index}>
              <div className="card-top">
                <span>{project.index}</span>
                <span>{project.label}</span>
              </div>
              <div className="card-orbit" aria-hidden="true">
                <span className="orbital-core">
                  <img src="/assets/de-omega-point-emblem-v2.png" alt="" />
                </span>
              </div>
              <div>
                <h3>{project.title}</h3>
                <p>{project.copy}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="quantum" id="quantum" aria-labelledby="quantum-title">
        <div className="quantum-inner section-shell">
          <div className="quantum-copy">
            <p className="kicker">Quantum frontier / Q‑01</p>
            <h2 id="quantum-title">
              Where possibility<br />
              <span>becomes architecture.</span>
            </h2>
            <p className="quantum-lede">
              Could quantum sensors give a crew an independent way to check an automated navigation estimate? That is one question linking our interest in sensing, simulation and human oversight.
            </p>
            <p className="quantum-note">
              Any proposed advantage needs to be tested against existing methods.
            </p>
            <div className="quantum-domains" aria-label="Quantum exploration domains">
              <span>Computation</span>
              <span>Sensing</span>
              <span>Simulation</span>
            </div>
          </div>

          <div className="quantum-visual" aria-hidden="true">
            <div className="quantum-hud">
              <span>Q‑STATE</span>
              <span>COHERENCE / ACTIVE</span>
            </div>
            <div className="bloch-sphere">
              <span className="axis axis-x" />
              <span className="axis axis-y" />
              <span className="axis axis-z" />
              <span className="orbit orbit-a" />
              <span className="orbit orbit-b" />
              <span className="state-vector" />
              <span className="qubit-core">|ψ⟩</span>
              <span className="state-label state-zero">|0⟩</span>
              <span className="state-label state-one">|1⟩</span>
            </div>
            <div className="quantum-equation">
              |ψ⟩ = α|0⟩ + β|1⟩
            </div>
          </div>
        </div>
      </section>

      <section className="artifact section-shell" aria-labelledby="artifact-title">
        <div className="artifact-image">
          <svg className="vessel-edge-defs" width="0" height="0" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><defs><filter id="vessel-edge-cleanup" x="-5%" y="-5%" width="110%" height="110%" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB"><feMorphology in="SourceAlpha" operator="erode" radius="0.0019 0.0033" result="trimmed"/><feGaussianBlur in="trimmed" stdDeviation="0.00045 0.00075" result="soft-edge"/><feComposite in="SourceGraphic" in2="soft-edge" operator="in"/></filter></defs></svg>
          <img
            src="/assets/de-omega-command-ship.png"
            alt="The De-Omega-Point command ship in three-quarter view"
          />
          <span className="ship-designation" aria-hidden="true">DOP / COMMAND 01</span>
          <span className="corner top-left" aria-hidden="true" />
          <span className="corner top-right" aria-hidden="true" />
          <span className="corner bottom-left" aria-hidden="true" />
          <span className="corner bottom-right" aria-hidden="true" />
        </div>
        <div className="artifact-copy">
          <p className="kicker">Command vessel / 01</p>
          <h2 id="artifact-title">The flagship of<br /><span>the long horizon.</span></h2>
          <p>
            The De-Omega-Point command ship represents our operating philosophy:
            disciplined engineering, human intelligence at the centre and the
            courage to build beyond familiar orbit.
          </p>
          <div className="coordinate-row">
            <span>Origin / Adelaide</span>
            <span>Status / Concept art</span>
          </div>
        </div>
      </section>

      <section className="principles section-shell" id="principles" aria-labelledby="principles-title">
        <div className="section-index">03 / Principles</div>
        <div>
          <p className="kicker">Our operating code</p>
          <h2 id="principles-title">Human value is not a feature.<br /><span>It is the architecture.</span></h2>
          <div className="principle-list">
            <div><strong>01</strong><h3>Human agency first</h3><p>People retain control, choice and meaningful participation.</p></div>
            <div><strong>02</strong><h3>Proof over spectacle</h3><p>Real outcomes, measurable utility and honest evidence.</p></div>
            <div><strong>03</strong><h3>Systems that compound</h3><p>Build reusable intelligence, infrastructure and capability.</p></div>
            <div><strong>04</strong><h3>Future generations count</h3><p>Optimise beyond the immediate transaction and the present moment.</p></div>
          </div>
        </div>
      </section>

      <section className="contact" id="contact" aria-labelledby="contact-title">
        <div className="contact-orbit" aria-hidden="true">
          <img src="/assets/de-omega-point-emblem-v2.png" alt="" />
        </div>
        <p className="eyebrow"><span /> Transmission open</p>
        <h2 id="contact-title">The future needs<br /><em>builders.</em></h2>
        <p>
          We welcome conversations with researchers, engineers and organisations working on human oversight of AI in space and defence. Please share only public information.
        </p>
        <p><a href="/ai-assurance/" style={{ color: "inherit", textDecoration: "underline" }}>Try the AI Agent Exposure Check ↗</a></p><a className="button primary" href="mailto:hello@de-omega-point.com?subject=Research%20enquiry">
          Discuss research <span aria-hidden="true">↗</span>
        </a>
      </section>

      <footer>
        <a className="brand" href="#top">
          <span className="brand-mark" aria-hidden="true">
            <img src="/assets/de-omega-point-emblem-v2.png" alt="" />
          </span>
          <span>De-Omega-Point</span>
        </a>
        <p>Humanity is the mission.</p>
        <p>© 2026 De-Omega-Point</p>
      </footer>
    </main>
  );
}
