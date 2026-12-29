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
const pct = (n:number,d:number) => d>0?(n/d*100):null;
const months = [{value:"01",label:"Janvier"},{value:"02",label:"Février"},{value:"03",label:"Mars"},{value:"04",label:"Avril"},{value:"05",label:"Mai"},{value:"06",label:"Juin"},{value:"07",label:"Juillet"},{value:"08",label:"Août"},{value:"09",label:"Septembre"},{value:"10",label:"Octobre"},{value:"11",label:"Novembre"},{value:"12",label:"Décembre"}];

export default function GmaoPerformanceScreen(){
 const { equipment, production } = useGmao();
 const [data,setData]=useState<Data>(blank),[ready,setReady]=useState(false);
 const [period,setPeriod]=useState<"month"|"year">("month");
 const [periodDate,setPeriodDate]=useState(today().slice(0,7));
 const [modal,setModal]=useState(false);
 const [asset,setAsset]=useState("plant"),[kind,setKind]=useState<StopKind>("Endogène");
 const [start,setStart]=useState(today()+"T08:00"),[end,setEnd]=useState(today()+"T09:00");
 const [cause,setCause]=useState(""),[note,setNote]=useState("");
 const [planned,setPlanned]=useState(""),[actual,setActual]=useState(""),[target,setTarget]=useState("85");
 const [plannedRun,setPlannedRun]=useState(""),[nominal,setNominal]=useState(""),[produced,setProduced]=useState(""),[good,setGood]=useState("");
 useEffect(()=>{AsyncStorage.getItem(KEY).then(raw=>{if(raw){try{const v=JSON.parse(raw);setData({...blank,...v,annual:{...blank.annual,...v.annual}})}catch{}}setReady(true)}).catch(()=>setReady(true))},[]);
 useEffect(()=>{if(ready)AsyncStorage.setItem(KEY,JSON.stringify(data)).catch(()=>undefined)},[data,ready]);
 const year=Number(periodDate.slice(0,4))||new Date().getFullYear(), month=periodDate.slice(5,7)||today().slice(5,7);
 const bounds=period==="year"?{from:`${year}-01-01`,to:`${year}-12-31`}:{from:`${year}-${month}-01`,to:`${year}-${month}-31`};
 const inPeriod=(date:string)=>date>=bounds.from&&date<=bounds.to;
 const filtered=useMemo(()=>data.stops.filter(s=>inPeriod(s.start.slice(0,10))),[data.stops,periodDate,period]);
 const productionDays=production.filter(p=>inPeriod(p.date)).map(p=>p.date);
 const stopDays=filtered.map(s=>s.start.slice(0,10));
 const dayCount=new Set([...productionDays,...stopDays]).size;
 const monthHours=dayCount*24;
 const endogenous=filtered.filter(s=>s.kind==="Endogène");
 const endogenousHours=endogenous.reduce((n,s)=>n+hours(s.start,s.end),0);
 const exogenousHours=filtered.filter(s=>s.kind==="Exogène").reduce((n,s)=>n+hours(s.start,s.end),0);
 const stoppedHours=endogenousHours+exogenousHours;
 const operatingHours=Math.max(0,monthHours-stoppedHours);
 const availableHours=Math.max(0,monthHours-endogenousHours);
 const availability=pct(availableHours,monthHours);
 const utilization=pct(operatingHours,availableHours);
 const absoluteUtilization=pct(operatingHours,monthHours);
 const mttr=endogenous.length?endogenousHours/endogenous.length:null;
 const run=num(plannedRun), cap=num(nominal), total=num(produced), goodT=num(good);
 const performance=cap>0&&operatingHours>0?total/(cap*operatingHours)*100:null;
 const quality=total>0?goodT/total*100:null;
 const trs=availability!==null&&performance!==null&&quality!==null?availability*Math.min(100,performance)*quality/10000:null;
 const metricsFor=(equipmentId:string)=>{const stops=filtered.filter(s=>s.equipmentId===equipmentId||s.equipmentId==="plant");const endo=stops.filter(s=>s.kind==="Endogène").reduce((n,s)=>n+hours(s.start,s.end),0);const exo=stops.filter(s=>s.kind==="Exogène").reduce((n,s)=>n+hours(s.start,s.end),0);const available=Math.max(0,monthHours-endo);const operating=Math.max(0,monthHours-endo-exo);return {endo,exo,available,operating,availability:pct(available,monthHours),utilization:pct(operating,available),absolute:pct(operating,monthHours)}};
 const saveStop=()=>{if(!cause.trim()||hours(start,end)<=0)return;setData(d=>({...d,stops:[{id:id(),equipmentId:asset,kind,start,end,cause:cause.trim(),note:note.trim()},...d.stops]}));setModal(false);setCause("");setNote("")};
 const saveAnnual=()=>setData(d=>({...d,annual:{year,plannedHours:num(planned),completedHours:num(actual),targetTRS:num(target)}}));
 if(!ready)return <View><Text style={{color:C.muted}}>Chargement des données locales…</Text></View>;
 return <View style={{gap:12}}>
  <SectionTitle title="Disponibilité et utilisation des équipements" caption="Calculs selon les jours réellement saisis en Production ou dans le journal des arrêts"/>
  <Picker value={period} onChange={setPeriod} options={[{value:"month",label:"Affichage mensuel"},{value:"year",label:"Affichage annuel"}]}/>
  <Field label="Période de référence (AAAA-MM)" value={periodDate} onChangeText={v=>{if(/^\\d{4}-\\d{2}$/.test(v))setPeriodDate(v);else setPeriodDate(v)}} placeholder="2026-12"/>
  {period==="month"?<Picker label="Mois" value={month} onChange={v=>setPeriodDate(`${year}-${v}`)} options={months}/>:null}
  <Panel>
   <SectionTitle title="Base de calcul" caption={period==="month"?"Mois sélectionné":"Année sélectionnée"}/>
   <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}>
    <Stat label="Jours saisis" value={String(dayCount)} unit="jours"/>
    <Stat label="Heures de mois" value={monthHours.toFixed(1)} unit="h"/>
    <Stat label="Arrêts endogènes" value={endogenousHours.toFixed(1)} unit="h"/>
    <Stat label="Arrêts exogènes" value={exogenousHours.toFixed(1)} unit="h"/>
   </View>
   <Text style={{fontSize:11,color:C.muted}}>Un jour est compté une seule fois, même si deux chaînes de production ou plusieurs arrêts sont saisis à cette date.</Text>
  </Panel>
  <Panel>
   <SectionTitle title="Indicateurs — usine entière" caption="Les arrêts programmés et induits ne sont pas inclus dans ces formules."/>
   <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}>
    <Stat label="Heures de marche" value={operatingHours.toFixed(2)} unit="h"/>
    <Stat label="Heures disponibles" value={availableHours.toFixed(2)} unit="h"/>
    <Stat label="Coefficient disponibilité" value={availability===null?"—":availability.toFixed(2)} unit="%"/>
    <Stat label="Coefficient utilisation" value={utilization===null?"—":utilization.toFixed(2)} unit="%"/>
    <Stat label="Utilisation absolue" value={absoluteUtilization===null?"—":absoluteUtilization.toFixed(2)} unit="%"/>
    <Stat label="MTTR endogène" value={mttr===null?"—":mttr.toFixed(2)} unit="h/panne"/>
   </View>
  </Panel>
  <Panel>
   <SectionTitle title="Indicateurs par équipement" caption="Chaque équipement utilise les heures d’arrêts qui lui sont affectées et la même base de jours saisis."/>
   {equipment.length===0?<EmptyState title="Aucun équipement" detail="Ajoutez les équipements dans le Parc."/>:equipment.map(e=>{const m=metricsFor(e.id);return <View key={e.id} style={{paddingVertical:9,borderTopWidth:1,borderTopColor:C.line,gap:5}}>
    <Text style={{fontWeight:"800",color:C.deep}}>{e.code?e.code+" · ":""}{e.name}</Text>
    <Text style={{fontSize:11,color:C.muted}}>{e.area||e.category||"Équipement"} · Arrêts endogènes {m.endo.toFixed(2)} h · Exogènes {m.exo.toFixed(2)} h</Text>
    <View style={{flexDirection:"row",gap:6,flexWrap:"wrap"}}>
     <Stat label="H. marche" value={m.operating.toFixed(1)} unit="h"/>
     <Stat label="H. disponible" value={m.available.toFixed(1)} unit="h"/>
     <Stat label="Disponibilité" value={m.availability===null?"—":m.availability.toFixed(1)} unit="%"/>
     <Stat label="Utilisation" value={m.utilization===null?"—":m.utilization.toFixed(1)} unit="%"/>
     <Stat label="Util. absolue" value={m.absolute===null?"—":m.absolute.toFixed(1)} unit="%"/>
    </View>
   </View>})}
  </Panel>
  <Panel>
   <SectionTitle title="Journal des arrêts" caption="Les arrêts sont affectés à un équipement ou à l’usine entière."/>
   <Button compact label="＋ Enregistrer un arrêt" onPress={()=>setModal(true)}/>
   {filtered.length===0?<EmptyState title="Aucun arrêt sur cette période" detail="Ajoutez les arrêts de production pour calculer les indicateurs."/>:filtered.map(s=><View key={s.id} style={{paddingVertical:9,borderTopWidth:1,borderTopColor:C.line,gap:3}}>
    <Text style={{fontWeight:"800",color:C.deep}}>{s.kind} · {s.cause}</Text>
    <Text style={{fontSize:11,color:C.muted}}>{s.start.replace("T"," ")} → {s.end.replace("T"," ")} · {hours(s.start,s.end).toFixed(2)} h · {equipment.find(e=>e.id===s.equipmentId)?.name??(s.equipmentId==="plant"?"Usine entière":"Équipement supprimé")}</Text>
    {s.note?<Text style={{fontSize:12,color:C.muted}}>{s.note}</Text>:null}
    <Text onPress={()=>setData(d=>({...d,stops:d.stops.filter(x=>x.id!==s.id)}))} style={{color:C.red,fontSize:12,fontWeight:"700"}}>Supprimer</Text>
   </View>)}
  </Panel>
  <Panel>
   <SectionTitle title="Calcul du TRS" caption="Saisir la capacité nominale et les tonnages de la période"/>
   <Field label="Capacité nominale (t/h)" value={nominal} onChangeText={setNominal} keyboardType="decimal-pad"/>
   <Field label="Production totale (t)" value={produced} onChangeText={setProduced} keyboardType="decimal-pad"/>
   <Field label="Production conforme (t)" value={good} onChangeText={setGood} keyboardType="decimal-pad"/>
   <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}>
    <Stat label="Disponibilité" value={availability===null?"—":availability.toFixed(1)} unit="%"/>
    <Stat label="Performance" value={performance===null?"—":performance.toFixed(1)} unit="%"/>
    <Stat label="Qualité" value={quality===null?"—":quality.toFixed(1)} unit="%"/>
   </View>
   <Text style={{fontSize:12,color:C.muted}}>TRS = Disponibilité × Performance × Qualité. Les heures de marche sont calculées à partir des jours saisis et des arrêts endogènes + exogènes.</Text>
   <Text style={{fontSize:26,fontWeight:"900",color:C.green}}>TRS : {trs===null?"—":trs.toFixed(2)+" %"}</Text>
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
