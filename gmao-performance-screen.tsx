import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGmao } from "@/lib/gmao-store";
import { C, Field, Panel, Picker, SectionTitle, Stat } from "@/components/gmao-ui";

type Block={id:string;name:string;kind?:string;equipmentIds?:string[]};
const ARCH_KEY="prodgmao.plant-architecture.v2";
const months=[{value:"01",label:"Janvier"},{value:"02",label:"Février"},{value:"03",label:"Mars"},{value:"04",label:"Avril"},{value:"05",label:"Mai"},{value:"06",label:"Juin"},{value:"07",label:"Juillet"},{value:"08",label:"Août"},{value:"09",label:"Septembre"},{value:"10",label:"Octobre"},{value:"11",label:"Novembre"},{value:"12",label:"Décembre"}];
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().replace(/\s+/g," ").toLocaleLowerCase("fr-FR");
const pct=(n:number,d:number)=>d>0?n/d*100:null;
const h=(v:number)=>Math.max(0,Number(v)||0);
const fmt=(v:number|null)=>v===null?"—":v.toFixed(1);
export default function GmaoPerformanceScreen(){
 const {equipment,production,workOrders}=useGmao();
 const [blocks,setBlocks]=useState<Block[]>([]);
 const [period,setPeriod]=useState<"month"|"year">("month");
 const [date,setDate]=useState(new Date().toISOString().slice(0,7));
 useEffect(()=>{let live=true;AsyncStorage.getItem(ARCH_KEY).then(raw=>{if(live&&raw){try{const parsed=JSON.parse(raw);setBlocks(Array.isArray(parsed.blocks)?parsed.blocks:[])}catch{}}}).catch(()=>undefined);return()=>{live=false}},[]);
 const year=date.slice(0,4),month=date.slice(5,7);
 const from=period==="year"?year+"-01-01":year+"-"+month+"-01";
 const to=period==="year"?year+"-12-31":year+"-"+month+"-31";
 const inPeriod=(d:string)=>!!d&&d>=from&&d<=to;
 const orders=workOrders.filter(o=>inPeriod(o.failureDate||o.plannedDate||o.createdAt));
 const days=new Set([...production.filter(p=>inPeriod(p.date)).map(p=>p.date),...orders.filter(o=>h(o.downtimeHours)>0).map(o=>(o.failureDate||o.plannedDate||o.createdAt).slice(0,10))]).size;
 const base=days*24;
 const stopKind=(o:any)=>o.stopKind==="Exogène"?"Exogène":o.stopKind==="Endogène"?"Endogène":o.type==="Corrective"?"Endogène":null;
 const blockForEquipment=(id:string)=>blocks.filter(b=>(b.equipmentIds??[]).includes(id)||equipment.some(e=>e.id===id&&norm(e.area||"")===norm(b.name))).map(b=>b.id);
 const calc=(matches:(o:any)=>boolean)=>{
  const rows=orders.filter(o=>matches(o));
  const endo=rows.filter(o=>stopKind(o)==="Endogène").reduce((n,o)=>n+h(o.downtimeHours),0);
  const exo=rows.filter(o=>stopKind(o)==="Exogène").reduce((n,o)=>n+h(o.downtimeHours),0);
  const failures=rows.filter(o=>o.type==="Corrective");
  const downtime=endo+exo;
  const available=Math.max(0,base-endo),run=Math.max(0,base-endo-exo);
  const count=failures.length;
  const failureTypes=[...new Set(failures.map(o=>(o.failureType||"Non classée").trim()).filter(Boolean))].map(type=>({type,count:failures.filter(o=>(o.failureType||"Non classée").trim()===type).length}));
  return {endo,exo,available,run,availability:pct(available,base),utilization:pct(run,available),absolute:pct(run,base),count,mtbo:count?base/count:null,mtbf:count?run/count:null,mttr:count?failures.reduce((n,o)=>n+h(o.downtimeHours),0)/count:null,downtime,failureTypes};
 };
 const plant=calc(()=>true);
 const blockRows=blocks.map(block=>({block,metrics:calc(o=>o.equipmentId==="plant"||o.equipmentId==="block:"+block.id||blockForEquipment(o.equipmentId).includes(block.id))}));
 const equipmentRows=equipment.map(item=>({item,metrics:calc(o=>o.equipmentId==="plant"||o.equipmentId===item.id||o.equipmentId.startsWith("block:")&&blockForEquipment(item.id).includes(o.equipmentId.slice(6)))}));
 const stat=(label:string,value:string,unit?:string)=><View style={{width:"48%",minWidth:128}}><Stat label={label} value={value} unit={unit}/></View>;
 const stats=(m:ReturnType<typeof calc>)=><View style={{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",rowGap:9,columnGap:6}}>
  {stat("Nombre de pannes",String(m.count))}
  {stat("MTBO",fmt(m.mtbo),"h")}
  {stat("MTBF",fmt(m.mtbf),"h")}
  {stat("MTTR",fmt(m.mttr),"h")}
  {stat("Arrêts endogènes",m.endo.toFixed(1),"h")}
  {stat("Arrêts exogènes",m.exo.toFixed(1),"h")}
  {stat("Heures de marche",m.run.toFixed(1),"h")}
  {stat("Heures disponibles",m.available.toFixed(1),"h")}
  {stat("Disponibilité",fmt(m.availability),"%")}
  {stat("Utilisation",fmt(m.utilization),"%")}
  {stat("Utilisation absolue",fmt(m.absolute),"%")}
 </View>;
 const scopeCard=(title:string,subtitle:string,m:ReturnType<typeof calc>,key:string)=><Panel key={key}><SectionTitle title={title} caption={subtitle}/>{stats(m)}{m.failureTypes.length?<View style={{marginTop:10,gap:5}}><Text style={{color:C.deep,fontWeight:"700",fontSize:12}}>Détail par type de panne</Text>{m.failureTypes.map(f=><Text key={f.type} style={{color:C.muted,fontSize:12}}>{f.type} : {f.count} panne(s)</Text>)}</View>:<Text style={{color:C.muted,fontSize:11,marginTop:8}}>Aucune panne corrective sur cette période.</Text>}</Panel>;
 return <View style={{gap:12}}>
  <SectionTitle title="Fiabilité, disponibilité et utilisation" caption="Indicateurs historiques et nouveaux indicateurs calculés à partir des OT et des jours saisis."/>
  <Picker value={period} onChange={setPeriod} options={[{value:"month",label:"Mensuel"},{value:"year",label:"Annuel"}]}/>
  <Field label="Année" value={year} onChangeText={v=>{if(/^\d{4}$/.test(v))setDate(v+"-"+month)}} keyboardType="numeric" placeholder="AAAA"/>
  {period==="month"?<Picker label="Mois" value={month} onChange={v=>setDate(year+"-"+v)} options={months}/>:null}
  {scopeCard("Usine entière",days+" jour(s) saisi(s) · Base "+base.toFixed(1)+" h",plant,"plant")}
  <SectionTitle title="Par bloc / zone" caption="Les OT de chaque bloc et de ses équipements sont regroupés."/>
  {blockRows.length?blockRows.map(({block,metrics})=>scopeCard(block.name+" · "+(block.kind||"Bloc"),"Indicateurs du bloc",metrics,block.id)):<Text style={{color:C.muted}}>Aucun bloc défini dans Architecture.</Text>}
  <SectionTitle title="Par équipement"/>
  {equipmentRows.map(({item,metrics})=>scopeCard((item.code?item.code+" · ":"")+item.name,"Zone / bloc : "+(item.area||"Non renseigné"),metrics,item.id))}
  <Text style={{fontSize:11,color:C.muted}}>MTBO = base horaire / nombre de pannes ; MTBF = heures de marche / nombre de pannes ; MTTR = heures d'arrêt correctif / nombre de pannes. Heures disponibles = base − arrêts endogènes. Heures de marche = base − arrêts endogènes − arrêts exogènes. Les valeurs non calculables sont affichées « — ».</Text>
 </View>;
}
