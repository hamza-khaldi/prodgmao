import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGmao } from "@/lib/gmao-store";
import { C, Field, Panel, Picker, SectionTitle, Stat } from "@/components/gmao-ui";

type Block={id:string;name:string;kind?:string;equipmentIds?:string[]};
type Link={id:string;from:string;to:string;mode:"Série"|"Parallèle"|"Indépendant"};
type StopRecord={id:string;targetId:string;kind:"Endogène"|"Exogène"|"Maintenance programmée";date:string;hours:number;reason:string;failureType?:string};
type StopTypeStat={type:string;count:number;hours:number};
const ARCH_KEY="prodgmao.plant-architecture.v2";
const months=[{value:"01",label:"Janvier"},{value:"02",label:"Février"},{value:"03",label:"Mars"},{value:"04",label:"Avril"},{value:"05",label:"Mai"},{value:"06",label:"Juin"},{value:"07",label:"Juillet"},{value:"08",label:"Août"},{value:"09",label:"Septembre"},{value:"10",label:"Octobre"},{value:"11",label:"Novembre"},{value:"12",label:"Décembre"}];
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().replace(/\s+/g," ").toLocaleLowerCase("fr-FR");
const pct=(n:number,d:number)=>d>0?n/d*100:null;
const h=(v:number)=>Math.max(0,Number(v)||0);
const fmt=(v:number|null)=>v===null?"—":v.toFixed(1);
export default function GmaoPerformanceScreen(){
 const {equipment,production,workOrders}=useGmao();
 const [blocks,setBlocks]=useState<Block[]>([]);
 const [links,setLinks]=useState<Link[]>([]);
 const [stops,setStops]=useState<StopRecord[]>([]);
 const [sort,setSort]=useState("breakdowns");
 const [period,setPeriod]=useState<"month"|"year">("month");
 const [date,setDate]=useState(new Date().toISOString().slice(0,7));
 useEffect(()=>{let live=true;Promise.all([AsyncStorage.getItem(ARCH_KEY),AsyncStorage.getItem("prodgmao.gmao-stops.v1")]).then(([raw,stopRaw])=>{if(!live)return;if(raw){try{const parsed=JSON.parse(raw);setBlocks(Array.isArray(parsed.blocks)?parsed.blocks:[]);setLinks(Array.isArray(parsed.links)?parsed.links:[])}catch{}}if(stopRaw){try{const parsed=JSON.parse(stopRaw);setStops(Array.isArray(parsed.stops)?parsed.stops.map((item:StopRecord)=>({...item,kind:item.kind==="Maintenance programmée"?"Endogène":item.kind,failureType:item.failureType||item.reason})):[])}catch{}}}).catch(()=>undefined);return()=>{live=false}},[]);
 const year=date.slice(0,4),month=date.slice(5,7);
 const from=period==="year"?year+"-01-01":year+"-"+month+"-01";
 const to=period==="year"?year+"-12-31":year+"-"+month+"-31";
 const inPeriod=(d:string)=>!!d&&d>=from&&d<=to;
 const inAnnualMaintenance=(o:any)=>String(o.description||"").includes("[EA_TASK_ID:")||String(o.id||"").startsWith("EA-")||String(o.title||"").startsWith("Entretien annuel");
 const periodOrders=workOrders.filter(o=>inPeriod(o.failureDate||o.plannedDate||o.createdAt));
 const annualOrders=periodOrders.filter(inAnnualMaintenance);
 const orders=periodOrders.filter(o=>!inAnnualMaintenance(o));
 const periodStops=stops.filter(s=>inPeriod(s.date));
 const days=new Set([...production.filter(p=>inPeriod(p.date)).map(p=>p.date),...periodStops.map(s=>s.date)]).size;
 const base=days*24;
 const stopKind=(o:any)=>o.stopKind==="Exogène"?"Exogène":o.stopKind==="Endogène"?"Endogène":o.type==="Corrective"?"Endogène":null;
 const independentIds=new Set(links.filter(l=>l.mode==="Indépendant").flatMap(l=>[l.from,l.to]));
 const blockForEquipment=(id:string)=>blocks.filter(b=>(b.equipmentIds??[]).includes(id)||equipment.some(e=>e.id===id&&norm(e.area||"")===norm(b.name))).map(b=>b.id);
 const calc=(matches:(o:any)=>boolean,targetId="plant")=>{
  const rows=orders.filter(o=>matches(o));
  const annualMaintenanceHours=annualOrders.filter(o=>targetId==="plant"||matches(o)).reduce((sum,o)=>sum+h(o.downtimeHours),0);
  const stopMatches=(st:StopRecord)=>targetId==="plant"||st.targetId===targetId||(targetId.startsWith("block:")&&st.targetId!=="plant"&&equipment.some(e=>e.id===st.targetId&&norm(e.area||"")===norm(blocks.find(b=>b.id===targetId.slice(6))?.name||"")));
  const localStops=periodStops.filter(stopMatches).filter(st=>!independentIds.has(st.targetId)&&!independentIds.has("equipment:"+st.targetId)).filter(st=>!orders.some(o=>{
   const orderDate=(o.failureDate||o.plannedDate||o.createdAt||"").slice(0,10);
   const sameTarget=targetId==="plant"||o.equipmentId===st.targetId||(targetId.startsWith("block:")&&(o.equipmentId==="block:"+targetId.slice(6)||blockForEquipment(o.equipmentId).includes(targetId.slice(6))));
   return sameTarget&&orderDate===st.date&&h(o.downtimeHours)===h(st.hours)&&stopKind(o)===st.kind;
  }));
  const endo=rows.filter(o=>stopKind(o)==="Endogène").reduce((n,o)=>n+h(o.downtimeHours),0)+localStops.filter(st=>st.kind==="Endogène").reduce((n,st)=>n+h(st.hours),0);
  const exo=rows.filter(o=>stopKind(o)==="Exogène").reduce((n,o)=>n+h(o.downtimeHours),0)+localStops.filter(st=>st.kind==="Exogène").reduce((n,st)=>n+h(st.hours),0);
  const failures=rows.filter(o=>o.type==="Corrective"&&stopKind(o)==="Endogène");
  const planned=localStops.filter(st=>st.kind==="Maintenance programmée").reduce((n,st)=>n+h(st.hours),0);
  const downtime=endo+exo;
  const available=Math.max(0,base-endo),run=Math.max(0,base-endo-exo);
  const failureCount=failures.length;const count=failureCount+localStops.filter(st=>st.kind==="Endogène"||st.kind==="Exogène").length;
  const typeRows=[...localStops.map(st=>({type:(st.failureType||st.reason||"Type non précisé").trim(),hours:h(st.hours)})),...failures.map(o=>({type:(o.failureType||"Motif non précisé").trim(),hours:h(o.downtimeHours)}))];
  const stopTypes:StopTypeStat[]=[...new Set(typeRows.map(r=>r.type))].map(type=>({type,count:typeRows.filter(r=>r.type===type).length,hours:typeRows.filter(r=>r.type===type).reduce((n,r)=>n+r.hours,0)})).sort((a,b)=>b.count-a.count||b.hours-a.hours);
  const failureTypes=[...new Set(failures.map(o=>(o.failureType||"Non classée").trim()).filter(Boolean))].map(type=>({type,count:failures.filter(o=>(o.failureType||"Non classée").trim()===type).length}));
  return {endo,exo,planned,annualMaintenance:annualMaintenanceHours,available,run,availability:pct(available,base),utilization:pct(run,available),absolute:pct(run,base),count,mtbo:count?base/count:null,mtbf:count?run/count:null,mttr:failureCount?failures.reduce((n,o)=>n+h(o.downtimeHours),0)/failureCount:null,downtime,failureTypes,stopTypes};
 };
 const blockRows=blocks.map(block=>({block,metrics:calc(o=>!independentIds.has("equipment:"+o.equipmentId)&&!independentIds.has(o.equipmentId)&&(o.equipmentId==="block:"+block.id||blockForEquipment(o.equipmentId).includes(block.id)),"block:"+block.id)}));
 const equipmentRows=equipment.map(item=>({item,metrics:calc(o=>o.equipmentId===item.id||o.equipmentId.startsWith("block:")&&blockForEquipment(item.id).includes(o.equipmentId.slice(6)),item.id)}));
 type Metrics=ReturnType<typeof calc>;
 const parallelMean=(values:(number|null)[])=>{
  const rates=values.filter((v):v is number=>v!==null&&v>0).map(v=>1/v);
  if(!rates.length)return null;
  if(rates.length===1)return 1/rates[0];
  if(rates.length>16)return Math.min(...values.filter((v):v is number=>v!==null&&v>0));
  let total=0;
  for(let mask=1;mask<(1<<rates.length);mask++){let sum=0,bits=0;for(let i=0;i<rates.length;i++)if(mask&(1<<i)){sum+=rates[i];bits++}total+=(bits%2?1:-1)/sum}
  return total>0?total:null;
 };
 const aggregateFailureTypes=(items:Metrics[])=>{const map=new Map<string,number>();for(const item of items)for(const row of item.failureTypes)map.set(row.type,(map.get(row.type)||0)+row.count);return [...map].map(([type,count])=>({type,count})).sort((a,b)=>b.count-a.count||a.type.localeCompare(b.type,"fr"))};
 const aggregateStopTypes=(items:Metrics[]):StopTypeStat[]=>{const map=new Map<string,{count:number;hours:number}>();for(const item of items)for(const row of item.stopTypes){const old=map.get(row.type)||{count:0,hours:0};map.set(row.type,{count:old.count+row.count,hours:old.hours+row.hours})}return [...map].map(([type,v])=>({type,...v})).sort((a,b)=>b.count-a.count||b.hours-a.hours||a.type.localeCompare(b.type,"fr"))};
 const combine=(items:Metrics[],mode:"Série"|"Parallèle"):Metrics=>{
  if(!items.length)return calc(()=>false);
  const combineFraction=(key:"availability"|"absolute")=>{
   const vals=items.map(m=>(m[key]??0)/100);
   return mode==="Série"?vals.reduce((a,b)=>a*b,1):1-vals.reduce((a,b)=>a*(1-b),1);
  };
  const availability=combineFraction("availability")*100,absolute=combineFraction("absolute")*100;
  const available=base*availability/100,run=base*absolute/100;
  const mtbo=mode==="Série"?(()=>{const rate=items.reduce((n,m)=>n+(m.mtbo&&m.mtbo>0?1/m.mtbo:0),0);return rate>0?1/rate:null})():parallelMean(items.map(m=>m.mtbo));
  const mtbf=mode==="Série"?(()=>{const rate=items.reduce((n,m)=>n+(m.mtbf&&m.mtbf>0?1/m.mtbf:0),0);return rate>0?1/rate:null})():parallelMean(items.map(m=>m.mtbf));
  const weights=items.map(m=>m.mtbf&&m.mtbf>0?1/m.mtbf:0),weightSum=weights.reduce((a,b)=>a+b,0);
  const mttr=weightSum>0?items.reduce((n,m,i)=>n+(m.mttr??0)*weights[i],0)/weightSum:null;
  const count=items.reduce((total,item)=>total+Math.trunc(item.count),0);
  return {endo:Math.max(0,base-available),exo:Math.max(0,available-run),planned:items.reduce((n,m)=>n+(m.planned||0),0),annualMaintenance:items.reduce((n,m)=>n+(m.annualMaintenance||0),0),available,run,availability,utilization:pct(run,available),absolute,count,mtbo,mtbf,mttr,downtime:Math.max(0,base-run),failureTypes:aggregateFailureTypes(items),stopTypes:aggregateStopTypes(items)};
 };
 const parallelGroups: string[][]=[];
 const parallelEdges=links.filter(l=>l.mode==="Parallèle");
 const addGroup=(ids:string[])=>{const unique=[...new Set(ids)];if(unique.length>1&&!parallelGroups.some(g=>g.some(id=>unique.includes(id))))parallelGroups.push(unique)};
 const groupedEdges=new Set<string>();
 for(const edge of parallelEdges){
  const sameSource=parallelEdges.filter(l=>l.from===edge.from);
  const sameTarget=parallelEdges.filter(l=>l.to===edge.to);
  if(sameSource.length>1){addGroup(sameSource.map(l=>l.to));sameSource.forEach(l=>groupedEdges.add(l.id))}
  if(sameTarget.length>1){addGroup(sameTarget.map(l=>l.from));sameTarget.forEach(l=>groupedEdges.add(l.id))}
 }
 for(const edge of parallelEdges)if(!groupedEdges.has(edge.id))addGroup([edge.from,edge.to]);
 const consumed=new Set<string>();
 const systemParts:Metrics[]=[];
 for(const group of parallelGroups){const rows=blockRows.filter(x=>group.includes(x.block.id));if(rows.length>1){rows.forEach(x=>consumed.add(x.block.id));systemParts.push(combine(rows.map(x=>x.metrics),"Parallèle"))}}
 for(const row of blockRows)if(!consumed.has(row.block.id)&&!independentIds.has(row.block.id))systemParts.push(row.metrics);
 const plantDirect=calc(o=>o.equipmentId==="plant");
 const plantAll=calc(o=>o.equipmentId==="plant");
 const plantTopology=systemParts.length?combine(plantDirect.count||plantDirect.endo||plantDirect.exo||plantDirect.planned?[...systemParts,plantDirect]:systemParts,"Série"):plantAll;
 // Compter les OT correctifs réels : un nombre de pannes est entier, jamais reconstitué depuis un taux.
 const plant={...plantTopology,annualMaintenance:annualOrders.reduce((sum,o)=>sum+h(o.downtimeHours),0),count:plantTopology.count,mtbo:plantTopology.count>0?base/plantTopology.count:null,mtbf:plantTopology.count>0?plantTopology.run/plantTopology.count:null};
 const sortMetric=(a:ReturnType<typeof calc>,b:ReturnType<typeof calc>,key:string)=>{const av=key==="breakdowns"?a.count:key==="downtime"?a.downtime:key==="availability"?a.availability??-1:key==="mtbo"?a.mtbo??-1:key==="mtbf"?a.mtbf??-1:key==="mttr"?a.mttr??-1:a.absolute??-1;const bv=key==="breakdowns"?b.count:key==="downtime"?b.downtime:key==="availability"?b.availability??-1:key==="mtbo"?b.mtbo??-1:key==="mtbf"?b.mtbf??-1:key==="mttr"?b.mttr??-1:b.absolute??-1;return key==="breakdowns"||key==="downtime"||key==="mttr"?bv-av:av-bv};

 const stat=(label:string,value:string,unit?:string)=><View style={{width:"48%",minWidth:128}}><Stat label={label} value={value} unit={unit}/></View>;
 const stats=(m:ReturnType<typeof calc>)=><View style={{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",rowGap:9,columnGap:6}}>
  {stat("Nombre d’arrêts (endo + exo)",String(m.count))}
  {stat("MTBO",fmt(m.mtbo),"h")}
  {stat("MTBF",fmt(m.mtbf),"h")}
  {stat("MTTR",fmt(m.mttr),"h")}
  {stat("Arrêts endogènes",m.endo.toFixed(1),"h")}
  {stat("Arrêts exogènes",m.exo.toFixed(1),"h")}
  {stat("Maintenance programmée (journal)",(m.planned||0).toFixed(1),"h")}
  {stat("Entretien annuel (hors calcul)",(m.annualMaintenance||0).toFixed(1),"h")}
  {stat("Heures de marche",m.run.toFixed(1),"h")}
  {stat("Heures disponibles",m.available.toFixed(1),"h")}
  {stat("Disponibilité",fmt(m.availability),"%")}
  {stat("Utilisation",fmt(m.utilization),"%")}
  {stat("Utilisation absolue",fmt(m.absolute),"%")}
 </View>;
 const scopeCard=(title:string,subtitle:string,m:ReturnType<typeof calc>,key:string)=><Panel key={key}><SectionTitle title={title} caption={subtitle}/>{stats(m)}{m.stopTypes.length?<View style={{marginTop:10,gap:5}}><Text style={{color:C.deep,fontWeight:"700",fontSize:12}}>Statistiques par type d’arrêt</Text>{m.stopTypes.map(f=><Text key={f.type} style={{color:C.muted,fontSize:12}}>{f.type} : {f.count} arrêt(s) · {f.hours.toFixed(1)} h</Text>)}</View>:null}{m.failureTypes.length?<View style={{marginTop:10,gap:5}}><Text style={{color:C.deep,fontWeight:"700",fontSize:12}}>Détail des pannes correctives</Text>{m.failureTypes.map(f=><Text key={f.type} style={{color:C.muted,fontSize:12}}>{f.type} : {f.count} panne(s)</Text>)}</View>:null}</Panel>;
 return <View style={{gap:12}}>
  <SectionTitle title="Fiabilité, disponibilité et utilisation" caption="Indicateurs calculés à partir des OT, du journal des arrêts et des jours saisis. Les heures des OT d’entretien annuel sont affichées séparément et exclues de la base mensuelle, des arrêts endogènes et exogènes."/>
  <Picker value={period} onChange={setPeriod} options={[{value:"month",label:"Mensuel"},{value:"year",label:"Annuel"}]}/>
  <Picker label="Classer par" value={sort} onChange={setSort} options={[{value:"breakdowns",label:"Nombre de pannes · décroissant"},{value:"downtime",label:"Heures d’arrêt · décroissant"},{value:"availability",label:"Disponibilité · croissant"},{value:"mtbo",label:"MTBO · croissant"},{value:"mtbf",label:"MTBF · croissant"},{value:"mttr",label:"MTTR · décroissant"},{value:"utilization",label:"Utilisation absolue · croissant"}]}/>
  <Field label="Année" value={year} onChangeText={v=>{if(/^\d{4}$/.test(v))setDate(v+"-"+month)}} keyboardType="numeric" placeholder="AAAA"/>
  {period==="month"?<Picker label="Mois" value={month} onChange={v=>setDate(year+"-"+v)} options={months}/>:null}
  {scopeCard("Usine entière",days+" jour(s) saisi(s) · Base "+base.toFixed(1)+" h",plant,"plant")}
  <SectionTitle title="Par bloc / zone" caption="Les OT sont regroupés par bloc ; les liaisons parallèles sont calculées comme des branches redondantes et les autres blocs en série."/>
  {blockRows.length?[...blockRows].sort((a,b)=>sortMetric(a.metrics,b.metrics,sort)).map(({block,metrics})=>scopeCard(block.name+" · "+(block.kind||"Bloc"),"Indicateurs du bloc",metrics,block.id)):<Text style={{color:C.muted}}>Aucun bloc défini dans Architecture.</Text>}
  <SectionTitle title="Par équipement"/>
  {[...equipmentRows].sort((a,b)=>sortMetric(a.metrics,b.metrics,sort)).map(({item,metrics})=>scopeCard((item.code?item.code+" · ":"")+item.name,"Zone / bloc : "+(item.area||"Non renseigné"),metrics,item.id))}
  <Text style={{fontSize:11,color:C.muted}}>MTBO = base horaire / nombre de pannes ; MTBF = heures de marche / nombre de pannes ; MTTR = heures d'arrêt correctif / nombre de pannes. Heures disponibles = base − arrêts endogènes. Heures de marche = base − arrêts endogènes − arrêts exogènes. Les valeurs non calculables sont affichées « — ».</Text>
 </View>;
}
