import subprocess,json,threading,time,sys
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
def sim(*a):return subprocess.check_output(['xcrun','simctl',*a],text=True)
devices=json.loads(sim('list','devices','available','-j'))['devices']
phone=next(d for k in sorted(devices,reverse=True) for d in devices[k] if 'iOS' in k and d['name'].startswith('iPhone'))
print(phone['name'],flush=True)
sim('bootstatus',phone['udid'],'-b')
stop=threading.Event()
result=[]
class Report(SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path=='/offline':
   server.shutdown()
   server.server_close()
  elif self.path.startswith('/result/'):
   result.append(self.path)
   stop.set()
  self.send_response(200)
  self.send_header('Access-Control-Allow-Origin','*')
  self.end_headers()
class Local(SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path!='/test':return super().do_GET()
  self.send_response(200)
  self.send_header('Content-Type','text/html')
  self.end_headers()
  self.wfile.write(b'''<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><iframe style="width:100%;height:95vh;border:0"></iframe><script>
const f=document.querySelector('iframe'),report=x=>fetch('http://127.0.0.1:8112/'+x),wait=ms=>new Promise(r=>setTimeout(r,ms)),get=k=>f.contentDocument.getElementById(k);
function check(ok,n){if(!ok)throw Error(n)}
function openYoga(query){return new Promise(r=>{f.onload=r;f.src='/de-movement/yoga-mastery/'+query})}
(async()=>{
 check(/iPhone/.test(navigator.userAgent),'iPhone');
 await openYoga('');
 for(let i=0;i<100 && get('offline').textContent!=='Offline ready';i++)await wait(200);
 check(get('offline').textContent==='Offline ready','install');
 check(f.contentDocument.documentElement.scrollWidth<=f.clientWidth+1,'overflow');
 get('days').children[0].click();
 get('ready').value='ok';get('ready').dispatchEvent(new Event('change'));
 get('steps').children[1].click();check(get('drawing').querySelector('svg'),'illustration');
 get('start').click();await wait(1400);get('start').click();check(get('clock').textContent!=='00:40'&&get('start').textContent==='Resume','clock');
 get('reset').click();check(get('clock').textContent==='00:40','reset');get('rest').click();check(get('phase').textContent==='Rest','rest');get('done').click();
 await report('offline');
 await openYoga('?review=1');
 check(get('ready').value==='rest'&&get('start').disabled,'review');
 check(get('count').textContent.startsWith('1 /'),'progress');
 await openYoga('?cold=2');
 check(get('drawing').querySelector('svg')&&get('days').children.length===4,'cold');
 await report('result/pass')
})().catch(e=>report('result/fail-'+encodeURIComponent(e.message)))
</script>''')
server=ThreadingHTTPServer(('127.0.0.1',8111),Local)
for srv in [server,ThreadingHTTPServer(('127.0.0.1',8112),Report)]:
 threading.Thread(target=srv.serve_forever,daemon=True).start()
sim('openurl',phone['udid'],'http://127.0.0.1:8111/test')
stop.wait(100)
print(result)
sys.exit(0 if result==['/result/pass'] else 1)
