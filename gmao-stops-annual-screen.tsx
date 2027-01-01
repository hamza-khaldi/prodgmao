import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGmao } from "@/lib/gmao-store";
import { useRouter } from "expo-router";
import { localDateKey } from "@/lib/gmao";
import { C, Button, ComboField, EmptyState, Field, Panel, Picker, SectionTitle } from "@/components/gmao-ui";
import type { WorkOrder } from "@/lib/gmao";

const KEY="prodgmao.gmao-stops.v1", ARCH="prodgmao.plant-architecture.v2";
type StopKind="Endogène"|"Exogène"|"Maintenance programmée";
type Stop={id:string;targetId:string;kind:StopKind;date:string;hours:number;reason:string;failureType?:string;notes?:string};
type Task={id:string;targetId:string;title:string;plannedDate:string;plannedEndDate?:string;predecessorId?:string;plannedHours:number;completedHours?:number;workforce?:number;progress?:number;status:"À faire"|"En cours"|"Terminée";notes:string};
type Block={id:string;name:string};
const mkid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=(v:string)=>Math.max(0,Number(v.replace(",","."))||0);
const months=["Jan","Fév","Mar","Avr","Mai","Juin","Juil","Août","Sep","Oct","Nov","Déc"];
const input={backgroundColor:"#fff",borderWidth:1,borderColor:"#d9dfdc",borderRadius:9,padding:10,color:"#173b32",fontSize:14} as const;
const dateMonth=(value:string)=>{const d=new Date(value+"T12:00:00");return Number.isNaN(d.getTime())?0:d.getMonth()};
const dayOfMonth=(value:string)=>{const d=new Date(value+"T12:00:00");return Number.isNaN(d.getTime())?1:d.getDate()};
const safeEnd=(task:Task)=>task.plannedEndDate||task.plannedDate;
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export default function GmaoStopsAnnualScreen(){
 const router=useRouter();
 const {equipment,saveWorkOrder,workOrders}=useGmao();
 const [blocks,setBlocks]=useState<Block[]>([]);
 const [stops,setStops]=useState<Stop[]>([]);
 const [tasks,setTasks]=useState<Task[]>([]);
 const [target,setTarget]=useState(""),[kind,setKind]=useState<StopKind>("Endogène"),[date,setDate]=useState(localDateKey()),[hours,setHours]=useState("1"),[reason,setReason]=useState(""),[failureType,setFailureType]=useState(""),[notes,setNotes]=useState("");
 const [taskTarget,setTaskTarget]=useState("plant"),[taskTitle,setTaskTitle]=useState(""),[taskDate,setTaskDate]=useState(localDateKey()),[taskEndDate,setTaskEndDate]=useState(localDateKey()),[predecessorId,setPredecessorId]=useState(""),[taskHours,setTaskHours]=useState("8"),[taskNotes,setTaskNotes]=useState(""),[taskWorkforce,setTaskWorkforce]=useState("1");
 const [targetSearch,setTargetSearch]=useState(""),[taskTargetSearch,setTaskTargetSearch]=useState("");
 const [dateMode,setDateMode]=useState<"all"|"range">("all"),[dateFrom,setDateFrom]=useState(new Date().getFullYear()+"-01-01"),[dateTo,setDateTo]=useState(localDateKey());
 const [section,setSection]=useState<"Arrêts"|"Entretien annuel">("Arrêts");
 useEffect(()=>{let live=true;Promise.all([AsyncStorage.getItem(KEY),AsyncStorage.getItem(ARCH)]).then(([raw,arch])=>{if(!live)return;try{if(raw){const d=JSON.parse(raw);setStops(Array.isArray(d.stops)?d.stops.map((item:Stop)=>({...item,kind:item.kind==="Maintenance programmée"?"Endogène":item.kind,failureType:item.failureType||item.notes||""})):[]);setTasks(Array.isArray(d.tasks)?d.tasks.map((t:Task)=>({...t,completedHours:t.completedHours??0,workforce:t.workforce??1,progress:t.progress??(t.status==="Terminée"?100:0),plannedEndDate:t.plannedEndDate||t.plannedDate})):[])}}catch{}try{if(arch){const d=JSON.parse(arch);setBlocks(Array.isArray(d.blocks)?d.blocks:[])}}catch{}}).catch(()=>undefined);return()=>{live=false}},[]);
 const persist=(nextStops:Stop[],nextTasks:Task[])=>{setStops(nextStops);setTasks(nextTasks);AsyncStorage.setItem(KEY,JSON.stringify({stops:nextStops,tasks:nextTasks})).catch(()=>Alert.alert("Erreur","Impossible d'enregistrer localement."))};
 const targets=useMemo(()=>[{value:"plant",label:"Usine entière"},...blocks.map(b=>({value:"block:"+b.id,label:"Bloc · "+b.name})),...equipment.map(e=>({value:e.id,label:"Équipement · "+(e.code?e.code+" · ":"")+e.name}))],[blocks,equipment]);
 const filterTargets=(query:string)=>targets.filter(o=>!query.trim()||o.label.toLocaleLowerCase("fr").includes(query.trim().toLocaleLowerCase("fr")));
 const targetName=(id:string)=>id==="plant"?"Usine entière":id.startsWith("block:")?blocks.find(b=>b.id===id.slice(6))?.name||"Bloc supprimé":equipment.find(e=>e.id===id)?.name||"Équipement supprimé";
 const addStop=()=>{const motif=reason.trim(),type=failureType.trim();if(!target||!motif||!type||num(hours)<=0){Alert.alert("Informations manquantes","Choisis un périmètre, un motif, un type de panne et une durée supérieure à zéro.");return}const row:Stop={id:mkid(),targetId:target,kind,date,hours:num(hours),reason:motif,failureType:type};persist([row,...stops],tasks);setReason("");setFailureType("");setTarget("");setTargetSearch("");setHours("1")};
 const addTask=()=>{if(!taskTitle.trim()){Alert.alert("Tâche manquante","Saisis le nom de la tâche.");return}if(taskEndDate<taskDate){Alert.alert("Dates invalides","La fin planifiée doit être égale ou postérieure au début.");return}const row:Task={id:mkid(),targetId:taskTarget,title:taskTitle.trim(),plannedDate:taskDate,plannedEndDate:taskEndDate,predecessorId:predecessorId||undefined,plannedHours:num(taskHours),completedHours:0,workforce:Math.max(0,Math.floor(num(taskWorkforce))),progress:0,status:"À faire",notes:taskNotes.trim()};persist(stops,[row,...tasks]);setTaskTitle("");setTaskNotes("");setPredecessorId("")};
 const generateOT=(t:Task)=>{const marker="[EA_TASK_ID:"+t.id+"]";const legacyTitle="Entretien annuel – "+t.title;const existing=workOrders.find(o=>o.id==="EA-"+t.id||o.description?.includes(marker)||(o.title===legacyTitle&&o.equipmentId===t.targetId&&o.plannedDate===t.plannedDate));if(existing){if(!existing.description?.includes(marker))saveWorkOrder({...existing,description:marker+" "+(existing.description||"Tâche issue du programme d'entretien annuel.")});Alert.alert("OT déjà créé","Cette tâche possède déjà un ordre de travail : "+existing.number+". Aucun doublon n'a été créé.");return}const order:WorkOrder={id:"EA-"+t.id,number:"EA-"+t.id.slice(-8).toUpperCase(),equipmentId:t.targetId,title:legacyTitle,type:"Préventive",priority:"Haute",status:"À planifier",plannedDate:t.plannedDate,description:marker+" "+(t.notes||"Tâche issue du programme d'entretien annuel."),diagnosis:"",actionTaken:"",technician:"",laborHours:0,downtimeHours:t.plannedHours,partsCost:0,createdAt:localDateKey()};saveWorkOrder(order);Alert.alert("OT créé","Un seul OT a été créé pour cette tâche : "+order.number+".")};
 const createStopOT=(s:Stop)=>{
  if(s.kind!=="Endogène"){Alert.alert("Type d'arrêt","La création d'un OT depuis cette liste est réservée aux arrêts endogènes.");return}
  const marker="[STOP_ID:"+s.id+"]";
  const existing=workOrders.find(o=>o.description?.includes(marker));
  if(existing){Alert.alert("OT déjà créé","Cet arrêt est déjà associé à l'OT "+existing.number+".");return}
  const order:WorkOrder={id:"STOP-"+s.id,number:"AR-"+s.id.slice(-8).toUpperCase(),equipmentId:s.targetId,title:"Arrêt - "+s.reason,type:"Corrective",priority:"Haute",status:"À planifier",plannedDate:s.date,failureDate:s.date,description:marker+" OT créé depuis le journal des arrêts.",diagnosis:s.reason,failureType:s.failureType||s.reason,actionTaken:"",technician:"",laborHours:0,downtimeHours:s.hours,partsCost:0,createdAt:localDateKey()};
  saveWorkOrder({...order,stopKind:s.kind} as WorkOrder);
  Alert.alert("OT créé","L'OT "+order.number+" a été créé à partir de cet arrêt.");
 };
 const removeStop=(id:string)=>persist(stops.filter(s=>s.id!==id),tasks);
 const updateTask=(t:Task,changes:Partial<Task>)=>{const next=tasks.map(x=>x.id===t.id?{...x,...changes}:x);persist(stops,next)};
 const year=new Date().getFullYear(),annual=tasks.filter(t=>t.plannedDate.startsWith(String(year))),done=annual.filter(t=>t.status==="Terminée").length;
 const inRange=(value:string)=>dateMode==="all"||(!!value&&value>=dateFrom&&value<=dateTo);
 const visibleStops=stops.filter(item=>inRange(item.date));
 const visibleOrders=workOrders.filter(o=>!String(o.description||"").includes("[EA_TASK_ID:")&&!String(o.id||"").startsWith("EA-")&&inRange(o.failureDate||o.plannedDate||o.createdAt||""));
 const linkedStopOrderIds=new Set(visibleStops.map(st=>workOrders.find(o=>o.description?.includes("[STOP_ID:"+st.id+"]"))?.id).filter(Boolean));
 const orderKind=(o:any)=>o.stopKind==="Exogène"?"Exogène":o.stopKind==="Endogène"?"Endogène":o.type==="Corrective"?"Endogène":null;
 const duplicateOrder=(o:any)=>visibleStops.some(st=>st.targetId===o.equipmentId&&(o.failureDate||o.plannedDate||o.createdAt||"").slice(0,10)===st.date&&Number(o.downtimeHours||0)===Number(st.hours||0)&&orderKind(o)===st.kind);
 const endo=visibleStops.filter(st=>st.kind==="Endogène").reduce((n,st)=>n+st.hours,0)+visibleOrders.filter(o=>orderKind(o)==="Endogène"&&!linkedStopOrderIds.has(o.id)&&!duplicateOrder(o)).reduce((n,o)=>n+num(String(o.downtimeHours||0)),0);
 const exo=visibleStops.filter(st=>st.kind==="Exogène").reduce((n,st)=>n+st.hours,0)+visibleOrders.filter(o=>orderKind(o)==="Exogène"&&!linkedStopOrderIds.has(o.id)&&!duplicateOrder(o)).reduce((n,o)=>n+num(String(o.downtimeHours||0)),0);
 const ganttWidth=12*58;
 return <View style={{gap:12}}>
  <Picker value={section} onChange={setSection} options={[{value:"Arrêts",label:"Arrêts"},{value:"Entretien annuel",label:"Entretien annuel"}]}/>
  {section==="Arrêts"?<>
   <SectionTitle title="Journal des arrêts indépendants" caption="Enregistre les arrêts sans créer d'ordre de travail. Les heures sont affectées à l'équipement, au bloc ou à l'usine."/>
   <Panel>
    <Text style={{color:C.deep,fontWeight:"800",fontSize:14}}>Nouvel arrêt</Text>
    <ComboField label="Périmètre concerné *" value={targetSearch} onChangeText={value=>{setTargetSearch(value);const found=targets.find(option=>option.label===value);setTarget(found?.value||"")}} options={targets.map(option=>option.label)} placeholder="Cliquer pour choisir un équipement, un bloc ou l’usine…"/>
    <Picker label="Classification" value={kind} onChange={v=>setKind(v as StopKind)} options={[{value:"Endogène",label:"Endogène · panne / maintenance programmée"},{value:"Exogène",label:"Exogène · cause externe"}]}/>
    <Field label="Date (AAAA-MM-JJ)" value={date} onChangeText={setDate} placeholder="AAAA-MM-JJ"/>
    <Field label="Durée de l'arrêt (heures)" value={hours} onChangeText={setHours} keyboardType="decimal-pad"/>
    <ComboField label="Motif de l’arrêt *" value={reason} onChangeText={setReason} options={Array.from(new Set(stops.map(st=>st.reason.trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"fr"))} placeholder="Cliquer pour choisir un motif ou saisir un nouveau…"/>
    <Field label="Type de panne (pour statistique) *" value={failureType} onChangeText={setFailureType} placeholder="Ex. mécanique, électrique, manque brut…"/>
    <Button label="Enregistrer l'arrêt" onPress={addStop}/>
   </Panel>
   <Panel><Text style={{color:C.deep,fontWeight:"800"}}>Période d’affichage</Text><Picker value={dateMode} onChange={v=>setDateMode(v as "all"|"range")} options={[{value:"all",label:"Toutes les dates"},{value:"range",label:"Entre deux dates"}]}/>{dateMode==="range"?<><Field label="Date de début (AAAA-MM-JJ)" value={dateFrom} onChangeText={setDateFrom}/><Field label="Date de fin (AAAA-MM-JJ)" value={dateTo} onChangeText={setDateTo}/></>:null}<Text style={{color:C.muted,fontSize:11}}>{visibleStops.length} arrêt(s) · {visibleOrders.length} OT sur la période</Text></Panel>
   <View style={{flexDirection:"row",gap:7,flexWrap:"wrap"}}>{[[ "Endogènes",endo],[ "Exogènes",exo]].map(([label,value])=><View key={String(label)} style={{flexGrow:1,backgroundColor:C.pale,borderRadius:10,padding:10}}><Text style={{fontSize:11,color:C.muted}}>{label}</Text><Text style={{fontSize:18,fontWeight:"800",color:C.deep}}>{Number(value).toFixed(1)} h</Text></View>)}</View>
   {visibleStops.length?visibleStops.map(s=>{const linkedOrder=workOrders.find(o=>o.description?.includes("[STOP_ID:"+s.id+"]"));return <Panel key={s.id}><Text style={{color:C.deep,fontWeight:"800"}}>{s.reason}</Text><Text style={{color:C.muted,fontSize:12}}>{targetName(s.targetId)} · {s.date} · {s.hours.toFixed(1)} h</Text><Text style={{color:s.kind==="Endogène"?C.red:s.kind==="Exogène"?C.blue:C.amber,fontWeight:"700",fontSize:12}}>{s.kind}</Text>{s.failureType?<Text style={{color:C.muted,fontSize:12}}>Type de panne : {s.failureType}</Text>:null}<View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}>{linkedOrder?<Pressable onPress={()=>router.setParams({openOrder:linkedOrder.id,openOrderNonce:String(Date.now())} as any)}><Text style={{color:C.blue,fontWeight:"700",fontSize:12}}>OT {linkedOrder.number} · {linkedOrder.status} ↗</Text></Pressable>:s.kind==="Endogène"?<Pressable onPress={()=>createStopOT(s)}><Text style={{color:C.green,fontWeight:"700"}}>Créer OT</Text></Pressable>:null}<Pressable onPress={()=>removeStop(s.id)}><Text style={{color:C.red,fontWeight:"700"}}>Supprimer</Text></Pressable></View></Panel>}) : <EmptyState title="Aucun arrêt enregistré" detail="Aucun arrêt sur cette période."/ >}
   {visibleOrders.length?<Panel><SectionTitle title="Ordres de travail de la période" caption="OT créés ou planifiés dans la plage sélectionnée."/>{visibleOrders.map(o=><Pressable key={o.id} onPress={()=>router.setParams({openOrder:o.id,openOrderNonce:String(Date.now())} as any)} style={{paddingVertical:9,borderBottomWidth:1,borderColor:"#e5ebe8",gap:3}}><Text style={{color:C.blue,fontWeight:"800"}}>OT {o.number} · {o.status} ↗</Text><Text style={{color:C.deep,fontSize:13}}>{o.title}</Text><Text style={{color:C.muted,fontSize:11}}>{targetName(o.equipmentId)} · {o.failureDate||o.plannedDate||o.createdAt} · {Number(o.downtimeHours||0).toFixed(1)} h · {o.failureType||"Type non précisé"}</Text></Pressable>)}</Panel>:null}
  </>:<>
   <SectionTitle title="Programme d'entretien annuel" caption="Suivi détaillé des tâches, avancement, charge de travail et calendrier Gantt."/>
   <Panel>
    <Text style={{color:C.deep,fontWeight:"800",fontSize:14}}>Ajouter une tâche annuelle</Text>
    <ComboField label="Périmètre" value={taskTargetSearch||targetName(taskTarget)} onChangeText={value=>{setTaskTargetSearch(value);const found=targets.find(option=>option.label===value);if(found)setTaskTarget(found.value)}} options={targets.map(option=>option.label)} placeholder="Rechercher usine, bloc, équipement, repère…"/>
    <Field label="Tâche à réaliser" value={taskTitle} onChangeText={setTaskTitle} placeholder="Ex. révision réducteur, contrôle structure..."/>
    <Field label="Date de début planifiée (AAAA-MM-JJ)" value={taskDate} onChangeText={v=>{setTaskDate(v);if(taskEndDate<v)setTaskEndDate(v)}}/>
    <Field label="Date de fin planifiée (AAAA-MM-JJ)" value={taskEndDate} onChangeText={setTaskEndDate}/>
    
    <Field label="Durée prévue (heures)" value={taskHours} onChangeText={setTaskHours} keyboardType="decimal-pad"/>
    <Field label="Effectif prévu (personnes)" value={taskWorkforce} onChangeText={setTaskWorkforce} keyboardType="numeric"/>
    <Field label="Consignes / remarques" value={taskNotes} onChangeText={setTaskNotes} placeholder="Travaux à réaliser, contraintes, sécurité..."/>
    <Button label="Ajouter au programme annuel" onPress={addTask}/>
   </Panel>
   <Panel><Text style={{color:C.muted,fontSize:12}}>Programme {year}</Text><Text style={{fontSize:22,fontWeight:"800",color:C.deep}}>{done}/{annual.length} tâches terminées</Text><Text style={{fontSize:12,color:C.muted}}>Durée calendaire du programme : {annual.length?Math.max(1,Math.round((new Date(Math.max(...annual.map(t=>new Date(safeEnd(t)+"T12:00:00").getTime()))).getTime()-new Date(Math.min(...annual.map(t=>new Date(t.plannedDate+"T12:00:00").getTime()))).getTime())/86400000)+1):0} jour(s) · Heures de travail prévues : {annual.reduce((n,t)=>n+t.plannedHours,0).toFixed(1)} h</Text><Text style={{fontSize:12,color:C.muted}}>Heures réalisées : {annual.reduce((n,t)=>n+(t.completedHours||0),0).toFixed(1)} h</Text><Text style={{fontSize:12,color:C.muted}}>Avancement moyen : {annual.length?Math.round(annual.reduce((n,t)=>n+(t.progress??(t.status==="Terminée"?100:0)),0)/annual.length):0}%</Text></Panel>
   <Panel>
    <SectionTitle title="Diagramme de Gantt" caption="Calendrier des durées planifiées. Les tâches peuvent se chevaucher ou se dérouler en parallèle."/>
    {annual.length?(()=>{
      const minMs=Math.min(...annual.map(t=>new Date(t.plannedDate+"T12:00:00").getTime()));
      const maxMs=Math.max(...annual.map(t=>new Date(safeEnd(t)+"T12:00:00").getTime()));
      const dayMs=86400000,spanDays=Math.max(1,Math.round((maxMs-minMs)/dayMs)+1),scale=Math.max(5,Math.min(14,320/spanDays)),timelineWidth=Math.max(320,spanDays*scale);
      const x=(dateValue:string)=>Math.max(0,Math.round((new Date(dateValue+"T12:00:00").getTime()-minMs)/dayMs*scale));
      const endX=(t:Task)=>x(safeEnd(t))+scale;
      const first=new Date(minMs).toISOString().slice(0,10),last=new Date(maxMs).toISOString().slice(0,10);
      return <><Text style={{fontSize:11,color:C.muted,marginBottom:8}}>{first} → {last} · {spanDays} jour(s)</Text>
       <ScrollView horizontal showsHorizontalScrollIndicator>
        <View style={{width:timelineWidth}}>
         <View style={{flexDirection:"row",justifyContent:"space-between",borderBottomWidth:1,borderColor:C.line,paddingBottom:6}}><Text style={{fontSize:10,color:C.muted}}>{first}</Text><Text style={{fontSize:10,color:C.muted}}>{last}</Text></View>
         {annual.map(t=>{const left=x(t.plannedDate),width=Math.max(8,endX(t)-left);return <View key={t.id} style={{height:49,justifyContent:"center",borderBottomWidth:1,borderColor:C.line,overflow:"visible"}}>
          <Text numberOfLines={1} style={{fontSize:10,color:C.deep,marginBottom:3}}>{t.title}</Text>
          <View style={{position:"absolute",left,width,height:13,backgroundColor:"#B7DCCF",borderRadius:6}}/>
         </View>})}
        </View>
       </ScrollView>
       <Text style={{fontSize:10,color:C.muted}}>Chaque barre représente uniquement la période planifiée de la tâche. Les chevauchements sont conservés ; la durée calendaire correspond à l’intervalle global, et non à la somme des durées individuelles.</Text>
      </>;
    })():<Text style={{padding:12,color:C.muted}}>Aucune tâche planifiée pour {year}.</Text>}
   </Panel>
   {tasks.length?tasks.map(t=>{const progress=clamp(t.progress??(t.status==="Terminée"?100:0),0,100);return <Panel key={t.id}>
    <Text style={{color:C.deep,fontWeight:"800",fontSize:15}}>{t.title}</Text>
    <Text style={{color:C.muted,fontSize:12}}>{targetName(t.targetId)} · {t.plannedDate} → {safeEnd(t)} · {t.plannedHours.toFixed(1)} h prévues</Text>
    
    <Text style={{fontSize:12,color:C.deep,fontWeight:"700"}}>Avancement : {progress}% · {Number(t.completedHours||0).toFixed(1)} h réalisées / {t.plannedHours.toFixed(1)} h prévues</Text>
    <Field label="Avancement (%)" value={String(progress)} onChangeText={v=>updateTask(t,{progress:clamp(num(v),0,100),status:num(v)>=100?"Terminée":num(v)>0?"En cours":"À faire"})} keyboardType="numeric"/>
    <Field label="Heures réalisées" value={String(t.completedHours||0)} onChangeText={v=>updateTask(t,{completedHours:num(v)})} keyboardType="decimal-pad"/>
    <Field label="Effectif mobilisé (personnes)" value={String(t.workforce??1)} onChangeText={v=>updateTask(t,{workforce:Math.floor(num(v))})} keyboardType="numeric"/>
    <Field label="Remarques / causes de retard" value={t.notes||""} onChangeText={v=>updateTask(t,{notes:v})} placeholder="Ex. retard de livraison, manque de personnel..."/>
    <Picker label="Statut" value={t.status} onChange={v=>updateTask(t,{status:v as Task["status"],progress:v==="Terminée"?100:progress})} options={[{value:"À faire",label:"À faire"},{value:"En cours",label:"En cours"},{value:"Terminée",label:"Terminée"}]}/>
    
    <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}><Button label="Générer OT" compact onPress={()=>generateOT(t)}/><Button label="Supprimer" compact tone="outline" onPress={()=>Alert.alert("Supprimer la tâche","Confirmer la suppression de cette tâche du programme annuel ?",[{text:"Annuler",style:"cancel"},{text:"Supprimer",style:"destructive",onPress:()=>persist(stops,tasks.filter(x=>x.id!==t.id))}])}/></View>
   </Panel>}) : <EmptyState title="Programme annuel vide" detail="Ajoute les opérations de maintenance planifiées pour l'année."/>}
  </>}
 </View>;
}
