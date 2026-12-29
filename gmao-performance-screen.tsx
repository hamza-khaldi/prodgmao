import React, { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGmao } from "@/lib/gmao-store";
import { Button, C, EmptyState, Field, FormModal, Panel, Picker, SectionTitle, Stat } from "@/components/gmao-ui";

type StopKind = "Endogène" | "Exogène" | "Maintenance programmée" | "Induite";
type Stop = { id:string; equipmentId:string; kind:StopKind; start:string; end:string; cause:string; note:string };
type Annual = { year:number; plannedHours:number; completedHours:number; targetTRS:number };
type Data = { stops:Stop[]; annual:Annual };
const KEY = "prodgmao.gmao-performance.v1";
const today = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const hours = (a:string,b:string) => { const x=Date.parse(a),y=Date.parse(b); return Number.isFinite(x)&&Number.isFinite(y)&&y>x?(y-x)/3600000:0; };
const id = () => Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const blank:Data = { stops:[], annual:{year:new Date().getFullYear(),plannedHours:0,completedHours:0,targetTRS:85} };
const num = (v:string) => Math.max(0,Number(v.replace(",","."))||0);

export default function GmaoPerformanceScreen(){
 const { equipment } = useGmao();
 const [data,setData]=useState<Data>(blank),[ready,setReady]=useState(false);
 const [period,setPeriod]=useState<"month"|"year">("month");
 const [modal,setModal]=useState(false);
 const [asset,setAsset]=useState("plant"),[kind,setKind]=useState<StopKind>("Endogène");
 const [start,setStart]=useState(today()+"T08:00"),[end,setEnd]=useState(today()+"T09:00");
 const [cause,setCause]=useState(""),[note,setNote]=useState("");
 const [planned,setPlanned]=useState(""),[actual,setActual]=useState(""),[target,setTarget]=useState("85");
 const [plannedRun,setPlannedRun]=useState(""),[nominal,setNominal]=useState(""),[produced,setProduced]=useState(""),[good,setGood]=useState("");
 useEffect(()=>{AsyncStorage.getItem(KEY).then(raw=>{if(raw){try{const v=JSON.parse(raw);setData({...blank,...v,annual:{...blank.annual,...v.annual}})}catch{}}setReady(true)}).catch(()=>setReady(true))},[]);
 useEffect(()=>{if(ready)AsyncStorage.setItem(KEY,JSON.stringify(data)).catch(()=>undefined)},[data,ready]);
 const year=new Date().getFullYear(), month=today().slice(0,7);
 const filtered=useMemo(()=>data.stops.filter(s=>period==="year"?s.start.slice(0,4)===String(year):s.start.slice(0,7)===month),[data.stops,period,year,month]);
 const stopHours=filtered.reduce((n,s)=>n+hours(s.start,s.end),0);
 const endogenous=filtered.filter(s=>s.kind==="Endogène");
 const endogenousHours=endogenous.reduce((n,s)=>n+hours(s.start,s.end),0);
 const exogenousHours=filtered.filter(s=>s.kind==="Exogène").reduce((n,s)=>n+hours(s.start,s.end),0);
 const mttr=endogenous.length?endogenousHours/endogenous.length:null;
 const run=num(plannedRun), cap=num(nominal), total=num(produced), goodT=num(good);
 const operating=Math.max(0,run-stopHours);
 const availability=run>0?operating/run*100:null;
 const performance=cap>0&&operating>0?total/(cap*operating)*100:null;
 const quality=total>0?goodT/total*100:null;
 const trs=availability!==null&&performance!==null&&quality!==null?availability*Math.min(100,performance)*quality/10000:null;
 const saveStop=()=>{if(!cause.trim()||hours(start,end)<=0)return;setData(d=>({...d,stops:[{id:id(),equipmentId:asset,kind,start,end,cause:cause.trim(),note:note.trim()},...d.stops]}));setModal(false);setCause("");setNote("")};
 const saveAnnual=()=>setData(d=>({...d,annual:{year,plannedHours:num(planned),completedHours:num(actual),targetTRS:num(target)}}));
 if(!ready)return <View><Text style={{color:C.muted}}>Chargement des données locales…</Text></View>;
 return <View style={{gap:12}}>
  <SectionTitle title="TRS, disponibilité et arrêts" caption="Calculs basés sur les saisies de la période sélectionnée"/>
  <Picker value={period} onChange={setPeriod} options={[{value:"month",label:"Mois en cours"},{value:"year",label:"Année en cours"}]}/>
  <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}>
   <Stat label="Arrêts totaux" value={stopHours.toFixed(1)} unit="h" accent={C.red}/>
   <Stat label="Endogènes" value={endogenousHours.toFixed(1)} unit="h" accent={C.amber}/>
   <Stat label="Exogènes" value={exogenousHours.toFixed(1)} unit="h" accent={C.blue}/>
  </View>
  <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}>
   <Stat label="MTTR endogène" value={mttr===null?"—":mttr.toFixed(2)} unit="h/panne"/>
   <Stat label="Pannes endogènes" value={String(endogenous.length)}/>
   <Stat label="Disponibilité" value={availability===null?"—":availability.toFixed(1)} unit="%"/>
  </View>
  <Panel>
   <SectionTitle title="Calcul du TRS" caption="Saisir les heures planifiées, la capacité nominale et les tonnages"/>
   <Field label="Temps de production planifié (h)" value={plannedRun} onChangeText={setPlannedRun} keyboardType="decimal-pad"/>
   <Field label="Capacité nominale (t/h)" value={nominal} onChangeText={setNominal} keyboardType="decimal-pad"/>
   <Field label="Production totale (t)" value={produced} onChangeText={setProduced} keyboardType="decimal-pad"/>
   <Field label="Production conforme (t)" value={good} onChangeText={setGood} keyboardType="decimal-pad"/>
   <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}>
    <Stat label="Disponibilité" value={availability===null?"—":availability.toFixed(1)} unit="%"/>
    <Stat label="Performance" value={performance===null?"—":performance.toFixed(1)} unit="%"/>
    <Stat label="Qualité" value={quality===null?"—":quality.toFixed(1)} unit="%"/>
   </View>
   <Text style={{fontSize:12,color:C.muted}}>TRS = Disponibilité × Performance × Qualité. Le temps d’arrêt retranché ici comprend les arrêts saisis pour la période.</Text>
   <Text style={{fontSize:26,fontWeight:"900",color:C.green}}>TRS : {trs===null?"—":trs.toFixed(2)+" %"}</Text>
  </Panel>
  <Panel>
   <SectionTitle title="Journal des arrêts" caption="Les arrêts endogènes et exogènes sont comptabilisés séparément"/>
   <Button compact label="＋ Enregistrer un arrêt" onPress={()=>setModal(true)}/>
   {filtered.length===0?<EmptyState title="Aucun arrêt sur cette période" detail="Ajoutez les arrêts de production pour calculer les indicateurs."/>:filtered.map(s=><View key={s.id} style={{paddingVertical:9,borderTopWidth:1,borderTopColor:C.line,gap:3}}>
    <Text style={{fontWeight:"800",color:C.deep}}>{s.kind} · {s.cause}</Text>
    <Text style={{fontSize:11,color:C.muted}}>{s.start.replace("T"," ")} → {s.end.replace("T"," ")} · {hours(s.start,s.end).toFixed(2)} h · {equipment.find(e=>e.id===s.equipmentId)?.name??(s.equipmentId==="plant"?"Usine entière":"Équipement supprimé")}</Text>
    {s.note?<Text style={{fontSize:12,color:C.muted}}>{s.note}</Text>:null}
    <Text onPress={()=>setData(d=>({...d,stops:d.stops.filter(x=>x.id!==s.id)}))} style={{color:C.red,fontSize:12,fontWeight:"700"}}>Supprimer</Text>
   </View>)}
  </Panel>
  <Panel>
   <SectionTitle title="Entretien annuel" caption={String(year)+" · budget et réalisation de maintenance préventive"}/>
   <Field label="Heures d’entretien prévues sur l’année" value={planned} onChangeText={setPlanned} keyboardType="decimal-pad"/>
   <Field label="Heures d’entretien réalisées" value={actual} onChangeText={setActual} keyboardType="decimal-pad"/>
   <Field label="Objectif TRS annuel (%)" value={target} onChangeText={setTarget} keyboardType="decimal-pad"/>
   <Button label="Enregistrer le bilan annuel" onPress={saveAnnual}/>
   <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}>
    <Stat label="Réalisation entretien" value={num(planned)>0?Math.min(100,num(actual)/num(planned)*100).toFixed(1):"—"} unit="%"/>
    <Stat label="Heures restantes" value={Math.max(0,num(planned)-num(actual)).toFixed(1)} unit="h"/>
    <Stat label="Objectif TRS" value={data.annual.targetTRS.toFixed(1)} unit="%"/>
   </View>
   <Text style={{fontSize:11,color:C.muted}}>Les heures annuelles enregistrées sont conservées localement sur ce téléphone.</Text>
  </Panel>
  <FormModal visible={modal} title="Déclarer un arrêt" onClose={()=>setModal(false)} onSave={saveStop}>
   <Picker label="Équipement / périmètre" value={asset} onChange={setAsset} options={[{value:"plant",label:"Usine entière"},...equipment.map(e=>({value:e.id,label:(e.code?e.code+" · ":"")+e.name}))]}/>
   <Picker label="Nature de l’arrêt" value={kind} onChange={setKind} options={[{value:"Endogène",label:"Endogène — panne interne"},{value:"Exogène",label:"Exogène — cause externe"},{value:"Maintenance programmée",label:"Maintenance programmée"},{value:"Induite",label:"Arrêt induit"}]}/>
   <Field label="Début (AAAA-MM-JJTHH:mm)" value={start} onChangeText={setStart}/>
   <Field label="Fin (AAAA-MM-JJTHH:mm)" value={end} onChangeText={setEnd}/>
   <Field label="Cause" value={cause} onChangeText={setCause}/>
   <Field label="Description / action" value={note} onChangeText={setNote}/>
  </FormModal>
 </View>;
}
