apex.jQuery(function () {
"use strict";
const get=id=>document.getElementById(id);
if(!get("graph-grid"))return;
const create=(tag,text,className)=>{
 const item=document.createElement(tag);
 if(text!==undefined)item.textContent=text;
 if(className)item.className=className;
 return item;
};
const palette={root:"#17665b",finance:"#216f8c",social:"#7554a7"};
const money=new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const numbers=new Intl.NumberFormat("pt-BR");
const reports={
 transfers:{head:["Data","Origem","Destino","Valor"],body:[]},
 matches:{head:["CPF","Nome","Base financeira","Base social"],body:[]},
 social:{head:["Perfil de origem","Relação","Perfil de destino"],body:[]}
};
let response=null,nodes={},positions={},drawableEdges=[],redraw=[];
let selected=null,layer="all",currentReport="transfers",busy=false;
const maximumNeighbors=12;

function populate(data){
 response=data;
 nodes={};
 for(const person of data.people){
  if(!person.finance&&!person.social)continue;
  nodes[person.id]={name:person.name,type:"root",kind:"CPF consultado",
   finance:person.finance,social:person.social,
   text:"CPF "+person.masked+". Presença: "+(person.finance&&person.social?"base financeira e rede social":person.finance?"base financeira":"rede social")+"."};
 }
 const distinct=new Map();
 for(const edge of data.edges){
  for(const [id,name] of [[edge.from,edge.fromName],[edge.to,edge.toName]]){
   const noun=edge.type==="finance"?"Conta bancária":"Perfil social";
   const node=nodes[id]??{name,type:edge.type,kind:noun,text:""};
   node[edge.type]=true;
   if(node.type!=="root"){
    const both=node.finance&&node.social;
    node.type=both?"root":edge.type;
    node.kind=both?"Correspondência entre bases":noun;
    node.text=both?"Aparece como contraparte na base financeira e na rede social.":"Aparece em uma conexão com um CPF consultado.";
   }
   nodes[id]=node;
  }
  if(edge.from!==edge.to)distinct.set(edge.type+"|"+edge.from+"|"+edge.to,edge);
 }
 drawableEdges=[...distinct.values()];
 positions=Object.fromEntries(["all","finance","social"].map(mode=>[mode,layout(data.people,mode)]));
 reports.transfers.body=data.edges.filter(e=>e.type==="finance").map(e=>[
  e.date,e.fromName,e.toName,e.amount==null?"—":money.format(e.amount)
 ]);
 reports.social.body=data.edges.filter(e=>e.type==="social").map(e=>[e.fromName,"Segue",e.toName]);
 reports.matches.body=data.people.map(p=>[p.masked,p.name,p.finance?"Encontrado":"—",p.social?"Encontrado":"—"]);
 get("person-name").textContent=numbers.format(data.requested)+(data.requested===1?" CPF consultado":" CPFs consultados");
 get("person-cpf").textContent="Bases financeira e social";
 get("sources-found").textContent=data.found+" de "+data.requested;
 get("both-count").textContent=numbers.format(data.both);
 get("fin-count").textContent=numbers.format(data.finance);
 get("social-count").textContent=numbers.format(data.social);
}
function layout(people,mode){
 const coords={};
 const anchors=people.filter(person=>mode==="all"?(person.finance||person.social):person[mode]).map(person=>person.id);
 const anchorSet=new Set(anchors);
 const lanes={finance:[],social:[],shared:[]};
 const visible=new Set(drawableEdges.filter(edge=>mode==="all"||edge.type===mode).flatMap(edge=>[edge.from,edge.to]));
 for(const id of visible){
  if(anchorSet.has(id))continue;
  const node=nodes[id];
  const group=mode==="all"&&node.finance&&node.social?"shared":mode==="all"?node.type:mode;
  if(lanes[group])lanes[group].push(id);
 }
 const columns=anchors.length>8?[42,56]:[49];
 place(anchors,columns,13,83,coords);
 place(lanes.finance.slice(0,maximumNeighbors),[14,28],12,83,coords);
 place(lanes.social.slice(0,maximumNeighbors),[72,86],12,83,coords);
 place(lanes.shared.slice(0,10),[65,35],18,78,coords);
 return coords;
}
function place(ids,columns,top,bottom,coords){
 const rows=Math.ceil(ids.length/columns.length);
 ids.forEach((id,i)=>{
  const row=Math.floor(i/columns.length);
  coords[id]=[columns[i%columns.length],rows===1?(top+bottom)/2:top+row*(bottom-top)/(rows-1)];
 });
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
  if((kind!=="all"&&kind!==edge.type)||!coords[edge.from]||!coords[edge.to])continue;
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
  const data=nodes[id],button=create("button",undefined,"node"+(data.type==="root"?" root":""));
  button.type="button";
  button.title=data.name;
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
 if(!item)return;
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
  row.append(...cells.map(value=>create("td",value??"—")));
  return row;
 }));
 setPressed("[data-report]","report",currentReport);
}

function renderNetwork(){
 const hasResults=Boolean(response?.found);
 const coords=positions[layer]||{};
 const visible=Object.keys(coords);
 if(!Object.hasOwn(coords,selected))selected=visible[0]??null;
 redraw=[];
 get("graph-grid").replaceChildren(...(hasResults&&visible.length?[graph(layer)]:[]));
 const shown=drawableEdges.filter(edge=>(layer==="all"||edge.type===layer)&&coords[edge.from]&&coords[edge.to]);
 const total=layer==="all"?((response?.finance||0)+(response?.social||0)):(response?.[layer]||0);
 const shownText=shown.length===1?"1 conexão":numbers.format(shown.length)+" conexões";
 get("graph-summary").textContent=hasResults?visible.length+" nós · "+shownText+
  (total>shown.length?" · "+numbers.format(total)+" registros na consulta":""):"";
 for(const id of ["filters","legend","side","reports"])get(id).hidden=!response;
 get("filters").hidden=!hasResults;
 get("legend").hidden=!hasResults||!visible.length;
 get("graph-grid").hidden=!hasResults||!visible.length;
 get("empty").hidden=hasResults&&visible.length>0;
 if(response){
  get("empty").firstElementChild.textContent=hasResults?"Sem conexões nesta base":"CPFs sem resultados";
  get("empty").lastElementChild.textContent=hasResults?"Selecione outra camada para continuar.":"Nenhum dos CPFs foi encontrado nas duas bases.";
 }
 setPressed("[data-layer]","layer",layer);
 if(selected)renderDetails();
 else{
  get("node-title").textContent="—";
  get("node-type").textContent="Sem nó selecionado";
  get("node-copy").textContent="";
 }
 requestAnimationFrame(updateSelection);
}
async function lookup(example){
 if(busy)return;
 const input=get("cpf");
 if(!example&&!input.value.trim()){input.focus();get("search-status").textContent="Informe os CPFs para pesquisar.";return;}
 busy=true;
 get("search").disabled=get("example").disabled=true;
 get("search-status").textContent="Consultando as duas bases…";
 try{
  const data=await apex.server.process("CROSS_GRAPH_LOOKUP",{x01:example?"":input.value,x02:example?"EXAMPLE":""},{dataType:"json"});
  if(!data.ok){get("search-status").textContent=data.message;return;}
  if(example&&data.example)input.value=data.example;
  layer="all";selected=null;currentReport="transfers";
  populate(data);
  renderReport();renderNetwork();
  get("search-status").textContent="";
 }catch{
  get("search-status").textContent="A consulta não pôde ser concluída. Tente novamente.";
 }finally{
  busy=false;
  get("search").disabled=get("example").disabled=false;
 }
}
document.querySelectorAll("[data-layer]").forEach(button=>button.addEventListener("click",()=>{
 layer=button.dataset.layer;renderNetwork();
}));
document.querySelectorAll("[data-report]").forEach(button=>button.addEventListener("click",()=>{
 currentReport=button.dataset.report;renderReport();
}));
get("search").addEventListener("click",()=>lookup(false));
get("example").addEventListener("click",()=>lookup(true));
get("cpf").addEventListener("keydown",event=>{
 if(event.key==="Enter"&&(event.ctrlKey||event.metaKey)){event.preventDefault();lookup(false);}
});
window.addEventListener("resize",updateSelection);
});
