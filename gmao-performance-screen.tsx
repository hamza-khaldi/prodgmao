import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGmao } from "@/lib/gmao-store";
import { C, Field, Panel, Picker, SectionTitle, Stat } from "@/components/gmao-ui";

type Block={id:string;name:string;kind?:string;equipmentIds?:string[]};
const ARCH_KEY="prodgmao.plant-architecture.v2";
const monthOptions=[{value:"01",label:"Janvier"},{value:"02",label:"Février"},{value:"03",label:"Mars"},{value:"04",label:"Avril"},{value:"05",label:"Mai"},{value:"06",label:"Juin"},{value:"07",label:"Juillet"},{value:"08",label:"Août"},{value:"09",label:"Septembre"},{value:"10",label:"Octobre"},{value:"11",label:"Novembre"},{value:"12",label:"Décembre"}];
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLocaleLowerCase("fr");
const pct=(n:number,d:number)=>d>0?(n/d*100):null;
const hours=(v:number)=>Math.max(0,Number(v)||0);
const display=(v:number|null)=>v===null?"—":v.toFixed(1);
export default function GmaoPerformanceScreen(){
 const {equipment,production,workOrders}=useGmao();
 const [blocks,setBlocks]=useState<Block[]>([]);
 const [period,setPeriod]=useState<"month"|"year">("month");
 const [date,setDate]=useState(new Date().toISOString().slice(0,7));
 useEffect(()=>{let live=true;AsyncStorage.getItem(ARCH_KEY).then(raw=>{if(live&&raw){try{const parsed=JSON.parse(raw);setBlocks(Array.isArray(parsed.blocks)?parsed.blocks:[])}catch{}}});return()=>{live=false}},[]);
 const year=date.slice(0,4),month=date.slice(5,7);
 const from=period==="year"?year+"-01-01":year+"-"+month+"-01";
 const to=period==="year"?year+"-12-31":year+"-"+month+"-31";
 const inPeriod=(d:string)=>!!d&&d>=from&&d<=to;
 const orders=workOrders.filter(o=>inPeriod(o.failureDate||o.plannedDate||o.createdAt));
 const days=new Set([...production.filter(p=>inPeriod(p.date)).map(p=>p.date),...orders.filter(o=>hours(o.downtimeHours)>0).map(o=>(o.failureDate||o.plannedDate||o.createdAt).slice(0,10))]).size;
 const base=days*24;
 const stopType=(o:any)=>o.stopKind==="Exogène"?"Exogène":o.stopKind==="Endogène"?"Endogène":o.type==="Corrective"?"Endogène":null;
 const calc=(matches:(o:any)=>boolean)=>{
  const rows=orders.filter(o=>matches(o)&&stopType(o));
  const endo=rows.filter(o=>stopType(o)==="Endogène").reduce((n,o)=>n+hours(o.downtimeHours),0);
  const exo=rows.filter(o=>stopType(o)==="Exogène").reduce((n,o)=>n+hours(o.downtimeHours),0);
  const available=Math.max(0,base-endo),run=Math.max(0,base-endo-exo);
  return {endo,exo,run,available,availability:pct(available,base),utilization:pct(run,available),absolute:pct(run,base)};
 };
 const all=calc(()=>true);
 const blockForEquipment=(id:string)=>blocks.filter(b=>(b.equipmentIds??[]).includes(id)||equipment.find(e=>e.id===id&&norm(e.area||"")===norm(b.name))).map(b=>b.id);
 const blockMetrics=blocks.map(b=>({block:b,metrics:calc(o=>o.equipmentId==="plant"||o.equipmentId==="block:"+b.id||blockForEquipment(o.equipmentId).includes(b.id))}));
 const equipmentMetrics=equipment.map(e=>({equipment:e,metrics:calc(o=>o.equipmentId==="plant"||o.equipmentId===e.id||o.equipmentId.startsWith("block:")&&blockForEquipment(e.id).includes(o.equipmentId.slice(6)))}));
 const renderStats=(m:ReturnType<typeof calc>)=><View style={{flexDirection:"row",gap:7,flexWrap:"wrap"}}>
  <Stat label="H. endogènes" value={m.endo.toFixed(1)} unit="h"/>
  <Stat label="H. exogènes" value={m.exo.toFixed(1)} unit="h"/>
  <Stat label="H. marche" value={m.run.toFixed(1)} unit="h"/>
  <Stat label="H. disponible" value={m.available.toFixed(1)} unit="h"/>
  <Stat label="Disponibilité" value={display(m.availability)} unit="%"/>
  <Stat label="Utilisation" value={display(m.utilization)} unit="%"/>
  <Stat label="Util. absolue" value={display(m.absolute)} unit="%"/>
 </View>;
 return <View style={{gap:12}}>
  <SectionTitle title="Fiabilité, disponibilité et utilisation" caption="Indicateurs calculés à partir des OT et des jours de production saisis."/>
  <Picker value={period} onChange={setPeriod} options={[{value:"month",label:"Mensuel"},{value:"year",label:"Annuel"}]}/>
  <Field label="Année" value={year} onChangeText={v=>{if(/^\d{4}$/.test(v))setDate(v+"-"+month)}} keyboardType="numeric" placeholder="AAAA"/>
  {period==="month"?<Picker label="Mois" value={month} onChange={v=>setDate(year+"-"+v)} options={monthOptions}/>:null}
  <Panel><SectionTitle title="Usine entière" caption={days+" jour(s) saisi(s) · Base "+base.toFixed(1)+" h"}/>{renderStats(all)}</Panel>
  <Panel><SectionTitle title="Par bloc / zone" caption="Les équipements rattachés au bloc sont regroupés automatiquement."/>
   {blockMetrics.length===0?<Text style={{color:C.muted,fontSize:12}}>Aucun bloc défini dans Architecture.</Text>:blockMetrics.map(({block,metrics})=><View key={block.id} style={{gap:7,paddingVertical:9,borderTopWidth:1,borderTopColor:C.line}}><Text style={{fontWeight:"800",color:C.deep}}>{block.name} · {block.kind||"Bloc"}</Text>{renderStats(metrics)}</View>)}
  </Panel>
  <Panel><SectionTitle title="Par équipement"/>
   {equipmentMetrics.map(({equipment:e,metrics})=><View key={e.id} style={{gap:7,paddingVertical:9,borderTopWidth:1,borderTopColor:C.line}}><Text style={{fontWeight:"800",color:C.deep}}>{e.code?e.code+" · ":""}{e.name}</Text><Text style={{fontSize:11,color:C.muted}}>Bloc / zone : {e.area||"Non renseigné"}</Text>{renderStats(metrics)}</View>)}
  </Panel>
  <Text style={{fontSize:11,color:C.muted}}>Formules : heures disponibles = heures de base − arrêts endogènes ; heures de marche = heures disponibles − arrêts exogènes. Les arrêts sont saisis dans les OT. Le TRS et son ancien journal séparé ne sont plus utilisés.</Text>
 </View>;
}
