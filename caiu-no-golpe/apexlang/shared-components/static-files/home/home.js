apex.jQuery(function () {
"use strict";
const get=id=>document.getElementById(id);
if(!get("graph-grid"))return;
const exampleSelect=get("example");
const create=(tag,text,className)=>{
 const item=document.createElement(tag);
 if(text!==undefined)item.textContent=text;
 if(className)item.className=className;
 return item;
};
const palette={root:"#17665b",finance:"#216f8c",social:"#7554a7"};
const money=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const numbers=new Intl.NumberFormat("pt-BR");
const templates={
 all:{finance:[[22,23],[16,57],[34,78]],social:[[75,22],[84,54],[69,78]]},
 finance:{finance:[[25,20],[23,73],[75,68]]},social:{social:[[73,19],[77,72],[25,71]]}
};
const reports={
 transfers:{head:["Data","Origem","Destino","Valor"],body:[]},
 registration:{head:["Campo","Base financeira","Base social","Resultado"],body:[]},
 posts:{head:["Publicação","Visualizações","Comentários","Curtidas"],body:[]}
};
const maxNeighbors=12;
let response=null,nodes={},positions={},drawableEdges=[],redraw=[];
let selected="a",layer="all",currentReport="transfers",busy=false;

function populate(data){
 response=data;
 nodes={a:{name:data.name,type:"root",kind:"Pessoa consultada",
   text:data.sourcesFound===2?"Encontrada na base financeira e na rede social.":"Encontrada em uma das fontes consultadas."}};
 const neighbors={finance:new Set(),social:new Set()};
 const distinctEdges=new Map();
 for(const edge of data.edges){
  for(const [id,name] of [[edge.from,edge.fromName],[edge.to,edge.toName]]){
   if(id==="a")continue;
   const list=neighbors[edge.type];
   list.add(id);
   const kind=edge.type==="finance"?"Conta bancária":"Perfil social";
   if(!nodes[id]){
    const value=edge.amount==null?"uma transferência":money.format(edge.amount);
    const text=edge.type==="finance"
      ? (edge.to==="a"?"Enviou "+value+" à pessoa consultada.":"Recebeu "+value+" da pessoa consultada.")
      : (edge.to==="a"?"Segue a pessoa consultada.":"É seguido pela pessoa consultada.");
    nodes[id]={name,type:edge.type,kind,text};
   }
  }
  if(edge.from!==edge.to)distinctEdges.set(edge.type+"|"+edge.from+"|"+edge.to,edge);
 }
 drawableEdges=[...distinctEdges.values()];
 positions={};
 for(const [mode,layers] of Object.entries(templates)){
  const coords={a:[50,49]};
  for(const [type,preset] of Object.entries(layers)){
   const visible=[...neighbors[type]].slice(0,maxNeighbors);
   for(const [i,id] of visible.entries()){
    if(visible.length<=3){coords[id]=preset[i];continue;}
    const split=type==="finance"?[16,33]:[67,84];
    const row=Math.floor(i/2),rowCount=Math.ceil(visible.length/2);
    coords[id]=[split[i%2],rowCount===1?49:14+row*69/(rowCount-1)];
   }
  }
  positions[mode]=coords;
 }
 reports.transfers.body=data.edges.filter(e=>e.type==="finance").map(e=>[
  e.date,e.fromName,e.toName,e.amount===null?"—":money.format(e.amount)
 ]);
 reports.registration.body=data.registration;
 reports.posts.body=data.posts;
 get("person-name").textContent=data.name;
 get("person-cpf").textContent=data.masked;
 get("sources-found").textContent=data.sourcesFound+" de 2";
 get("fin-count").textContent=numbers.format(data.finance);
 get("social-count").textContent=numbers.format(data.social);
}
function drawGraph(kind,host,cortex,nodeElements){
 const {clientWidth:w,clientHeight:h}=host, ratio=Math.min(window.devicePixelRatio||1,2);
 if(!w||!h)return;
 cortex.width=w*ratio;cortex.height=h*ratio;
 const context=cortex.getContext("2d");
 if(!context)return;
 context.scale(ratio,ratio);
 const coords=positions[kind];
 for(const edge of drawableEdges){
  if(!coords[edge.from]||!coords[edge.to])continue;
  const start=coords[edge.from],end=coords[edge.to];
  const left=start[0]*w/100,targetLeft=end[0]*w/100;
  const origin=nodeElements[edge.from],destination=nodeElements[edge.to];
  const sourceIcon=origin.firstChild,targetIcon=destination.firstChild;
  const sy=start[1]*h/100-origin.offsetHeight/2+sourceIcon.offsetTop+sourceIcon.offsetHeight/2;
  const ey=end[1]*h/100-destination.offsetHeight/2+targetIcon.offsetTop+targetIcon.offsetHeight/2;
  const length=Math.hypot(targetLeft-left,ey-sy);
  if(length<28)continue;
  const dx=(targetLeft-left)/length,dy=(ey-sy)/length;
  const boundary=targetIcon.offsetWidth/2+3;
  const arrowX=targetLeft-dx*boundary,arrowY=ey-dy*boundary;
  const isFocus=edge.from===selected||edge.to===selected;
  context.strokeStyle=context.fillStyle=palette[edge.type];
  context.globalAlpha=isFocus ? .83 : .37;
  context.lineWidth=isFocus?1.8:1.15;
  context.beginPath();context.moveTo(left,sy);context.lineTo(arrowX,arrowY);context.stroke();
  context.beginPath();context.moveTo(arrowX,arrowY);
  context.lineTo(arrowX-dx*8+dy*3.5,arrowY-dy*8-dx*3.5);
  context.lineTo(arrowX-dx*8-dy*3.5,arrowY-dy*8+dx*3.5);
  context.closePath();context.fill();
 }
}
function graph(kind){
 const view=create("div",undefined,"graph"), plane=create("div",undefined,"graph-layer"),canvas=create("canvas");
 const typeLabel={all:"Rede combinada",finance:"Rede financeira",social:"Rede social"}[kind];
 view.setAttribute("role","group");view.setAttribute("aria-label",typeLabel);
 canvas.setAttribute("aria-hidden","true");plane.append(canvas);view.append(plane);

 const drawn={};
 for(const [id,[x,y]] of Object.entries(positions[kind])){
  const data=nodes[id],button=create("button",undefined,"node"+(id==="a"?" root":""));
  button.type="button";
  button.style.left=x+"%";button.style.top=y+"%";button.style.setProperty("--type",palette[data.type]);
  button.setAttribute("aria-pressed",String(id===selected));
  const icon=create("i",{root:"◉",finance:"$",social:"↗"}[data.type]);
  icon.setAttribute("aria-hidden","true");
  button.append(icon,create("span",data.name));
  button.addEventListener("click",()=>{selected=id;renderDetails();updateSelection();});
  plane.append(button);drawn[id]=button;
 }
 const update=()=>{
  for(const [id,button] of Object.entries(drawn))button.setAttribute("aria-pressed",String(id===selected));
  drawGraph(kind,view,canvas,drawn);
 };
 redraw.push(update);
 let factor=1;
 const zoom=create("div",undefined,"zoom");
 for(const [text,label,step] of [["−","Reduzir grafo",-.15],["+","Ampliar grafo",.15],["Enquadrar","Restaurar enquadramento",0]]){
  const button=create("button",text);
  button.type="button";button.setAttribute("aria-label",label);
  button.addEventListener("click",()=>{
   factor=step?Math.min(1.6,Math.max(.7,factor+step)):1;
   plane.style.transform="scale("+factor+")";
  });
  zoom.append(button);
 }
 view.append(zoom);
 return view;
}
function updateSelection(){redraw.forEach(paint=>paint());}
function renderDetails(){
 const item=nodes[selected];
 get("node-title").textContent=item.name;
 get("node-type").textContent=item.kind;
 get("node-copy").textContent=item.text;
}
function setPressed(selector,key,value){
 document.querySelectorAll(selector).forEach(button=>button.setAttribute("aria-pressed",String(button.dataset[key]===value)));
}
function renderReport(){
 const report=reports[currentReport];
 get("headings").replaceChildren(...report.head.map(text=>{
  const item=create("th",text);item.scope="col";return item;
 }));
 if(!report.body.length){
  const row=create("tr"),cell=create("td","Nenhuma evidência nesta categoria.");
  cell.colSpan=report.head.length;row.append(cell);get("rows").replaceChildren(row);
 }else get("rows").replaceChildren(...report.body.map(cells=>{
  const row=create("tr");
  row.append(...cells.slice(0,report.head.length).map((text,index)=>{
   const cell=create("td");
   const target=currentReport==="posts"&&index>0?cells[index+3]:null;
   if(target&&text>0){
    const url=new URL(target,document.baseURI);
    if(url.origin===location.origin&&url.protocol===location.protocol){
     const button=create("button",String(text),"post-count");
     button.type="button";
     button.setAttribute("aria-label",report.head[index]+": "+text+" em "+cells[0]);
     button.addEventListener("click",()=>{
      const titles=["","Visualizações","Comentários","Curtidas"];
      const viewport=window.visualViewport??window;
      const width=Math.min(980,Math.floor((viewport.width??window.innerWidth)-28));
      const height=Math.min(740,Math.floor((viewport.height??window.innerHeight)-28));
      apex.navigation.dialog(url.href,{
       title:titles[index],modal:true,width,height,minWidth:0,minHeight:0,resizable:false,
       position:{my:"center",at:"center",of:window,collision:"fit"}
      },"t-Dialog-page--standard cng-post-modal",button);
     });
     cell.append(button);return cell;
    }
   }
   cell.textContent=text??"—";
   return cell;
  }));
  return row;
 }));
 setPressed("[data-report]","report",currentReport);
}

function renderNetwork(){
 const hasResults=Boolean(response?.found);
 const coords=positions[layer]||{};
 if(!Object.hasOwn(coords,selected))selected="a";
 redraw=[];
 get("graph-grid").replaceChildren(...(hasResults?[graph(layer)]:[]));
 const shown=drawableEdges.filter(edge=>coords[edge.from]&&coords[edge.to]);
 const total=layer==="all"?((response?.finance||0)+(response?.social||0)):(response?.[layer]||0);
 const count=shown.length;
 const shownText=count===1?"1 conexão":numbers.format(count)+" conexões";
 get("graph-summary").textContent=hasResults?Object.keys(coords).length+" nós · "+shownText+
  (total>count?" · "+numbers.format(total)+" registros na consulta":""):"";
 for(const id of ["filters","graph-grid","legend","side","reports"])get(id).hidden=!hasResults;
 get("empty").hidden=hasResults;
 if(!hasResults&&response){
  get("empty").firstElementChild.textContent="CPF sem resultados";
  get("empty").lastElementChild.textContent="Nenhum registro foi encontrado nas duas bases.";
 }
 setPressed("[data-layer]","layer",layer);
 if(hasResults)renderDetails();
 requestAnimationFrame(updateSelection);
}
async function lookup(example){
 if(busy)return;
 const input=get("cpf");
 if(!example&&!input.value.trim()){input.focus();get("search-status").textContent="Informe o CPF para pesquisar.";return;}
 busy=true;
 get("search").disabled=exampleSelect.disabled=true;
 get("search-status").textContent="Consultando as duas bases…";
 try{
  const data=await apex.server.process("HOME_GRAPH_LOOKUP",{x01:example?"":input.value,x02:example||""},{dataType:"json"});
  if(!data.ok){get("search-status").textContent=data.message;return;}
  if(example&&data.example)input.value=data.example;
  if(!example){
   exampleSelect.value="";
   const url=new URL(window.location.href);
   if(new URLSearchParams(url.hash.slice(1)).has("exemplo")){
    url.hash="";
    window.history.replaceState(window.history.state,"",url.href);
   }
  }
  layer="all";selected="a";currentReport="transfers";
  populate(data);
  renderReport();renderNetwork();
  get("search-status").textContent="";
 }catch{
  get("search-status").textContent="A consulta não pôde ser concluída. Tente novamente.";
 }finally{
  busy=false;
  get("search").disabled=exampleSelect.disabled=false;
 }
}
document.querySelectorAll("[data-layer]").forEach(button=>button.addEventListener("click",()=>{
 layer=button.dataset.layer;renderNetwork();
}));
document.querySelectorAll("[data-report]").forEach(button=>button.addEventListener("click",()=>{
 currentReport=button.dataset.report;renderReport();
}));
get("search").addEventListener("click",()=>lookup());
exampleSelect.addEventListener("change",()=>{
 const url=new URL(window.location.href);
 url.hash=exampleSelect.value?new URLSearchParams({exemplo:exampleSelect.value}).toString():"";
 window.history.replaceState(window.history.state,"",url.href);
 window.location.reload();
});
get("cpf").addEventListener("keydown",event=>{
 if(event.key==="Enter"){event.preventDefault();lookup();}
});
window.addEventListener("resize",updateSelection);
const requestedExample=new URLSearchParams(window.location.hash.slice(1)).get("exemplo");
if(requestedExample&&Array.from(exampleSelect.options).some(option=>option.value===requestedExample)){
 exampleSelect.value=requestedExample;
 lookup(requestedExample);
}else{
 exampleSelect.value="";
}
});
