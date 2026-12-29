import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGmao } from "@/lib/gmao-store";
import { C, Field, Picker } from "@/components/gmao-ui";

type Stop={equipmentId:string;kind:string;start:string;end:string};
const KEY="prodgmao.gmao-performance.v1";
const monthOptions=[{value:"01",label:"Janvier"},{value:"02",label:"Février"},{value:"03",label:"Mars"},{value:"04",label:"Avril"},{value:"05",label:"Mai"},{value:"06",label:"Juin"},{value:"07",label:"Juillet"},{value:"08",label:"Août"},{value:"09",label:"Septembre"},{value:"10",label:"Octobre"},{value:"11",label:"Novembre"},{value:"12",label:"Décembre"}];

const duration=(a:string,b:string)=>{const x=Date.parse(a),y=Date.parse(b);return Number.isFinite(x)&&Number.isFinite(y)&&y>x?(y-x)/3600000:0};
export default function EquipmentAvailability({equipmentId}:{equipmentId:string}){
 const {production}=useGmao();
 const [stops,setStops]=useState<Stop[]>([]);
 const [period,setPeriod]=useState<"month"|"year">("month");
 const [date,setDate]=useState(new Date().toISOString().slice(0,7));
 useEffect(()=>{let active=true;AsyncStorage.getItem(KEY).then(raw=>{if(active&&raw){try{setStops(JSON.parse(raw).stops??[])}catch{}}});return()=>{active=false}},[]);
 const year=date.slice(0,4),month=date.slice(5,7);
 const from=period==="year"?year+"-01-01":year+"-"+month+"-01";
 const to=period==="year"?year+"-12-31":year+"-"+month+"-31";
 const matches=(d:string)=>d>=from&&d<=to;
 const days=new Set([...production.filter(p=>matches(p.date)).map(p=>p.date),...stops.filter(s=>(s.equipmentId===equipmentId||s.equipmentId==="plant")&&matches(s.start.slice(0,10))).map(s=>s.start.slice(0,10))]).size;
 const base=days*24;
 const own=stops.filter(s=>(s.equipmentId===equipmentId||s.equipmentId==="plant")&&matches(s.start.slice(0,10)));
 const endo=own.filter(s=>s.kind==="Endogène").reduce((n,s)=>n+duration(s.start,s.end),0);
 const exo=own.filter(s=>s.kind==="Exogène").reduce((n,s)=>n+duration(s.start,s.end),0);
 const available=Math.max(0,base-endo),run=Math.max(0,base-endo-exo);
 const ratio=(v:number,d:number)=>d>0?(v/d*100).toFixed(1)+" %":"—";
 return <View style={{gap:5,padding:9,backgroundColor:C.pale,borderRadius:10}}>
  <Text style={{fontSize:11,fontWeight:"800",color:C.deep}}>Disponibilité & utilisation</Text>
  <Picker value={period} onChange={setPeriod} options={[{value:"month",label:"Mois"},{value:"year",label:"Année"}]}/><Field label="Année de calcul" value={year} onChangeText={v=>{if(/^\\d{4}$/.test(v))setDate(`${v}-${month}`)}} placeholder="AAAA" keyboardType="number-pad"/>{period==="month"?<Picker label="Mois de calcul" value={month} onChange={v=>setDate(`${year}-${v}`)} options={monthOptions}/>:null}
  <Text style={{fontSize:10,color:C.muted}}>Période : {period==="year"?year:year+"-"+month} · {days} jour(s) saisi(s) · Base {base.toFixed(1)} h</Text>
  <Text style={{fontSize:11,color:C.deep}}>Marche {run.toFixed(1)} h · Disponible {available.toFixed(1)} h</Text>
  <Text style={{fontSize:11,color:C.deep}}>Disponibilité {ratio(available,base)} · Utilisation {ratio(run,available)} · Absolue {ratio(run,base)}</Text>
 </View>;
}
