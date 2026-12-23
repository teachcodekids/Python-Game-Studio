importScripts('https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js');
const runtime=loadPyodide(); runtime.then(()=>postMessage({ready:true}),e=>postMessage({error:String(e)})); let keys={},busy=false;onmessage=async e=>{if(e.data.keys){keys=e.data.keys;return}if(busy)return;busy=true;try{const p=await runtime;p.setStdout({batched:s=>postMessage({log:s})});p.setStderr({batched:s=>postMessage({log:s})});p.globals.set('emit',s=>postMessage(JSON.parse(s)));p.globals.set('pressed',k=>!!keys[k]);p.globals.set('source',e.data.code);p.globals.set('asset_names',JSON.stringify(e.data.assets||[]));await p.runPythonAsync(`
import sys, types, json, asyncio, ast, traceback, difflib
available_assets=set(json.loads(asset_names))
m=types.ModuleType('game')
objects=[]; labels=[]; shapes=[]; bg='black'; width=640; height=480
class Sprite:
    def __init__(self,name,kind=False):
        if name not in available_assets: raise FileNotFoundError(f"Upload image {name!r} in My Assets first")
        self.name=name; self.kind=kind; self.x=0; self.y=0; self.width=96 if kind else 48; self.height=self.width; self.pose='idle'; self.direction='right'; self.visible=True; objects.append(self)
    def animate(self,pose): self.pose=pose
    def hide(self): self.visible=False
    def show(self): self.visible=True
    def move(self,x,y): self.x+=x; self.y+=y
    def resize(self,w,h): self.width=w; self.height=h
def screen(w,h):
    global width,height
    width=max(1,min(1920,int(w))); height=max(1,min(1080,int(h)))
def background(name):
    global bg
    bg=name
def clear(color="black"):
    global bg
    bg=color
    shapes.clear()
def circle(x,y,r,color="blue"): shapes.append(["circle",x,y,r,color])
def rect(x,y,w,h,color="white"): shapes.append(["rect",x,y,w,h,color])
def sprite(name): return Sprite(name)
def character(name): return Sprite(name,True)
def key_pressed(key): return bool(pressed(key))
def touching(a,b): return a.visible and b.visible and a.x<b.x+b.width and a.x+a.width>b.x and a.y<b.y+b.height and a.y+a.height>b.y
def text(value,x,y): labels.append([str(value),x,y])
frame_count=0
async def update():
    global frame_count
    frame_count+=1
    emit(json.dumps(dict(width=width,height=height,bg=bg,objects=[vars(o) for o in objects if o.visible],labels=labels,shapes=shapes)))
    labels.clear()
    shapes.clear()
    await asyncio.sleep(1/60)
for name in ['screen','background','clear','circle','rect','sprite','character','key_pressed','touching','text','update']: setattr(m,name,globals()[name])
sys.modules['game']=m
class Transform(ast.NodeTransformer):
    def visit_Expr(self,node):
        self.generic_visit(node)
        if isinstance(node.value,ast.Call) and isinstance(node.value.func,ast.Name) and node.value.func.id=='update': node.value=ast.Await(value=node.value)
        return node
    def visit_While(self,node):
        self.generic_visit(node)
        node.body.append(ast.Expr(value=ast.Await(value=ast.Call(func=ast.Attribute(value=ast.Name(id='asyncio',ctx=ast.Load()),attr='sleep',ctx=ast.Load()),args=[ast.Constant(value=0.001)],keywords=[]))))
        return node
    def visit_FunctionDef(self,node): return node
    def visit_AsyncFunctionDef(self,node): return node
tree=ast.fix_missing_locations(Transform().visit(ast.parse(source)))
namespace={'__name__':'__main__','asyncio':asyncio}
result=eval(compile(tree,'main.py','exec',flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT),namespace)
if result is not None: await result
if labels or shapes or frame_count==0: await update()
`);postMessage({done:true})}catch(err){postMessage({error:String(err)})}finally{busy=false}};
