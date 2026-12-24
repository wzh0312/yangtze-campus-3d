
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw,ImageFont,ImageOps
import ctypes as C,subprocess,os,re,json,hashlib,time,math
r=Path(__file__).resolve().parent;w=r/'gpu-proof';w.mkdir(exist_ok=True)
class Mem(C.Structure):
 _fields_=[('size',C.c_ulong),('load',C.c_ulong)]+[(x,C.c_ulonglong) for x in ['total','available','page','page_available','virtual','available_virtual','extended_available']]
m=Mem();m.size=C.sizeof(m)
assert C.windll.kernel32.GlobalMemoryStatusEx(C.byref(m)) and m.available>=6<<30,m.available
vram=subprocess.check_output(['nvidia-smi','--query-gpu=memory.free','--format=csv,noheader,nounits'],text=True)
assert int(vram.strip().splitlines()[0])>=4096,vram
os.environ.update(PLAYWRIGHT_BROWSERS_PATH=r'D:\GTA VI\blender_studio_v29_photo_refine_20261223\cache\v15_work\browsers',TEMP=str(w),TMP=str(w))
v37=Path(r'D:\GTA VI\历代版本\V37\preview_v37.html')
v38=r/'preview_v38.html'
a=json.loads((r/'v38-build-audit.json').read_text('utf8'))
assert hashlib.sha256(v38.read_bytes()).hexdigest()==a['v38_html_sha256']
gs="()=>{const c=document.getElementById('scene-canvas');const g=c.getContext('webgl2');const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)}"
fn=lambda n,b=False:ImageFont.truetype('C:/Windows/Fonts/'+('msyhbd.ttc' if b else 'msyh.ttc'),n)
def capture(p,n):
 p.screenshot(path=str(w/(n+'.jpg')),type='jpeg',quality=94,timeout=20000)
def cam(p,eye,target):
 p.evaluate('([p,t])=>window.__flyTo(p,t)',[eye,target]);p.wait_for_timeout(420)
 return p.evaluate('window.__walkState().camera')
def check(p):
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 rect=p.locator('.quick-dock').bounding_box()
 assert rect['x']>=-1 and rect['x']+rect['width']<=p.viewport_size['width']+1,rect
proof={}
with sync_playwright() as pw:
 br=pw.chromium.launch(headless=True,executable_path=pw.chromium.executable_path,args=['--enable-webgl','--ignore-gpu-blocklist','--use-angle=d3d11','--force_high_performance_gpu','--disable-software-rasterizer'])
 def boot(f,key='south_road',mode='orbit',view=(1280,770),touch=False):
  p=br.new_page(viewport={'width':view[0],'height':view[1]},has_touch=touch,is_mobile=touch,device_scale_factor=1,reduced_motion='reduce' if touch else 'no-preference')
  p.set_default_timeout(14000)
  errors=[];req=[]
  def deny(rt):req.append(rt.request.url);rt.abort()
  p.route(re.compile(r'^https?://'),deny)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
  p.goto(f.as_uri()+f'?view={key}&mode={mode}&walkqa=1&tourqa=1&pondqa=1&time=noon&weather=clear',wait_until='domcontentloaded',timeout=55000)
  p.wait_for_selector('#loading-overlay.done',state='attached',timeout=55000)
  p.locator('#campus-tour-start:enabled').wait_for()
  gpu=p.evaluate(gs);assert 'RTX 5080' in gpu,gpu
  check(p)
  proof.setdefault('gpu',gpu)
  return p,errors,req
 ref=[[-185,63,-41],[-171,3.5,-91]]
 near=[[-226,7.2,-65.0],[-159,2.3,-80.5]]
 def suppress(p):return p.add_style_tag(content='.brand-card,.toolbar,.walk-card,.landmark-wrap,.scene-edge,.quick-dock{visibility:hidden!important}')
 p,e,n=boot(v37);suppress(p)
 old=cam(p,*ref);capture(p,'01-v37-before');assert not e and not n,(e,n);p.close()
 p,e,n=boot(v38);s=suppress(p)
 aft=cam(p,*ref);capture(p,'02-v38-after')
 for k in 'xyz':assert abs(old[k]-aft[k])<1e-6,(old,aft)
 assert old['fov']==aft['fov']
 cam(p,*near);capture(p,'03-v38-street')
 cam(p,[325,127,-218],[268,7,-312]);capture(p,'04-v38-gemflower')
 s.evaluate('(e)=>e.remove()')
 p.locator('#landmark-toggle').click()
 assert p.locator('#landmark-bar button[data-view="gemflower"]').inner_text()=='宝石花社区'
 p.locator('#landmark-bar button[data-view="gemflower"]').click()
 p.wait_for_function("()=>window.__walkState().view==='gemflower'")
 assert '未改' in p.locator('#evidence-line').inner_text()
 p.locator('#campus-tour-start').click()
 p.wait_for_function("()=>window.__campusTourQA.state().elapsed>.25")
 p.evaluate('window.__campusTourQA.seek(39.5)')
 assert p.evaluate("window.__campusTourQA.state().active && window.__campusTourQA.state().elapsed>=39")
 p.keyboard.press('Escape');p.wait_for_function("()=>!window.__campusTourQA.state().active")
 p.evaluate('window.__flyTo([272.7,4.32,-481.24],[286.6,1.95,-461.8])')
 p.wait_for_timeout(500);p.wait_for_function("()=>window.__v36PondState().captures>0")
 proof['pond']=p.evaluate('window.__v36PondState()')
 assert not e and not n,(e,n)
 proof['desktop_same_camera_and_labels_and_tour']=True;p.close()
 p,e,n=boot(v38,mode='third')
 before=p.evaluate('window.__walkState()');assert before['walkable'] and abs(before['ground']-.117)<1e-4,before
 p.locator('#scene-canvas').focus()
 p.keyboard.down('w');p.wait_for_timeout(1450);p.keyboard.up('w')
 after=p.evaluate('window.__walkState()')
 assert after['walkable'] and abs(after['ground']-.117)<1e-4 and after['x']>before['x']+1.5 and abs(after['z']-before['z'])<.03,(before,after)
 proof['walk']={'x_before':before['x'],'x_after':after['x'],'world_z':after['z'],'ground':after['ground']}
 capture(p,'05-v38-walk')
 assert not e and not n,(e,n);p.close()
 p,e,n=boot(v38,view=(390,844),touch=True)
 p.locator('#landmark-toggle').tap()
 p.locator('#landmark-bar button[data-view="gemflower"]').tap()
 p.wait_for_function("()=>window.__walkState().view==='gemflower'")
 p.locator('#landmark-toggle').tap()
 p.locator('#landmark-bar button[data-view="south_road"]').tap()
 p.wait_for_function("()=>window.__walkState().view==='south_road'")
 check(p);capture(p,'06-v38-mobile')
 assert not e and not n,(e,n)
 proof['phone_390x844_emulated_landmarks']=True;p.close();br.close()
def panel(src,title,sub):
 im=Image.open(w/(src+'.jpg')).convert('RGB');out=Image.new('RGB',(im.width,im.height+88),'#f8f1e4');out.paste(im)
 d=ImageDraw.Draw(out);d.text((17,im.height+6),title,font=fn(30,True),fill='#252a30')
 d.text((18,im.height+49),sub,font=fn(19),fill='#5e5043')
 return out
p0=panel('01-v37-before','V37 · 修改前','大道南边是断开的草地；北侧已有步道。')
p1=panel('02-v38-after','V38 · 相同机位','保留大道与北侧步道，补齐大道南侧的独立步行带。')
sheet=Image.new('RGB',(p0.width*2+15,p0.height),'#ddd5c6');sheet.paste(p0,(0,0));sheet.paste(p1,(p0.width+15,0))
sheet.save(r/'V38-主教后道路同机位对比.jpg',quality=93,optimize=True)
p2=panel('03-v38-street','V38 · 主教后方近景','沿曲江路看两条步道与原有绿化。')
p2.save(r/'V38-主教后道路近景.jpg',quality=94,optimize=True)
p3=panel('04-v38-gemflower','V38 · 宝石花社区','新增已确认的地标名称，楼体和连廊不动。')
p3.save(r/'V38-宝石花社区定位.jpg',quality=93,optimize=True)
proof['zero_js_webgl_errors']=True;proof['zero_http_requests']=True
(r/'v38-gpu-audit.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n','utf8')
print(json.dumps(proof,ensure_ascii=False),flush=True)

