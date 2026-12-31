import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGmao } from "@/lib/gmao-store";
import { localDateKey } from "@/lib/gmao";
import { C, Button, EmptyState, Field, Panel, Picker, SectionTitle } from "@/components/gmao-ui";
import type { WorkOrder } from "@/lib/gmao";

const KEY="prodgmao.gmao-stops.v1", ARCH="prodgmao.plant-architecture.v2";
type StopKind="Endogène"|"Exogène"|"Maintenance programmée";
type Stop={id:string;targetId:string;kind:StopKind;date:string;hours:number;reason:string;notes:string};
type Task={id:string;targetId:string;title:string;plannedDate:string;plannedEndDate?:string;plannedHours:number;completedHours?:number;workforce?:number;progress?:number;status:"À faire"|"En cours"|"Terminée";notes:string};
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
 const {equipment,saveWorkOrder,workOrders}=useGmao();
 const [blocks,setBlocks]=useState<Block[]>([]);
 const [stops,setStops]=useState<Stop[]>([]);
 const [tasks,setTasks]=useState<Task[]>([]);
 const [target,setTarget]=useState("plant"),[kind,setKind]=useState<StopKind>("Exogène"),[date,setDate]=useState(localDateKey()),[hours,setHours]=useState("1"),[reason,setReason]=useState(""),[newReason,setNewReason]=useState(""),[notes,setNotes]=useState("");
 const [taskTarget,setTaskTarget]=useState("plant"),[taskTitle,setTaskTitle]=useState(""),[taskDate,setTaskDate]=useState(localDateKey()),[taskEndDate,setTaskEndDate]=useState(localDateKey()),[taskHours,setTaskHours]=useState("8"),[taskNotes,setTaskNotes]=useState(""),[taskWorkforce,setTaskWorkforce]=useState("1");
 const [targetSearch,setTargetSearch]=useState(""),[taskTargetSearch,setTaskTargetSearch]=useState("");
 const [section,setSection]=useState<"Arrêts"|"Entretien annuel">("Arrêts");
 useEffect(()=>{let live=true;Promise.all([AsyncStorage.getItem(KEY),AsyncStorage.getItem(ARCH)]).then(([raw,arch])=>{if(!live)return;try{if(raw){const d=JSON.parse(raw);setStops(Array.isArray(d.stops)?d.stops:[]);setTasks(Array.isArray(d.tasks)?d.tasks.map((t:Task)=>({...t,completedHours:t.completedHours??0,workforce:t.workforce??1,progress:t.progress??(t.status==="Terminée"?100:0),plannedEndDate:t.plannedEndDate||t.plannedDate})):[])}}catch{}try{if(arch){const d=JSON.parse(arch);setBlocks(Array.isArray(d.blocks)?d.blocks:[])}}catch{}}).catch(()=>undefined);return()=>{live=false}},[]);
 const persist=(nextStops:Stop[],nextTasks:Task[])=>{setStops(nextStops);setTasks(nextTasks);AsyncStorage.setItem(KEY,JSON.stringify({stops:nextStops,tasks:nextTasks})).catch(()=>Alert.alert("Erreur","Impossible d'enregistrer localement."))};
 const targets=useMemo(()=>[{value:"plant",label:"Usine entière"},...blocks.map(b=>({value:"block:"+b.id,label:"Bloc · "+b.name})),...equipment.map(e=>({value:e.id,label:"Équipement · "+(e.code?e.code+" · ":"")+e.name}))],[blocks,equipment]);
 const filterTargets=(query:string)=>targets.filter(o=>!query.trim()||o.label.toLocaleLowerCase("fr").includes(query.trim().toLocaleLowerCase("fr")));
 const targetName=(id:string)=>id==="plant"?"Usine entière":id.startsWith("block:")?blocks.find(b=>b.id===id.slice(6))?.name||"Bloc supprimé":equipment.find(e=>e.id===id)?.name||"Équipement supprimé";
 const addStop=()=>{const motif=(reason==="__new__"?newReason:reason).trim();if(!motif||motif==="__new__"||num(hours)<=0){Alert.alert("Informations manquantes","Choisis un motif existant ou saisis un nouveau motif, puis une durée supérieure à zéro.");return}const row:Stop={id:mkid(),targetId:target,kind,date,hours:num(hours),reason:motif,notes:notes.trim()};persist([row,...stops],tasks);setReason("");setNewReason("");setNotes("");setHours("1")};
 const addTask=()=>{if(!taskTitle.trim()){Alert.alert("Tâche manquante","Saisis le nom de la tâche.");return}if(taskEndDate<taskDate){Alert.alert("Dates invalides","La fin planifiée doit être égale ou postérieure au début.");return}const row:Task={id:mkid(),targetId:taskTarget,title:taskTitle.trim(),plannedDate:taskDate,plannedEndDate:taskEndDate,plannedHours:num(taskHours),completedHours:0,workforce:Math.max(0,Math.floor(num(taskWorkforce))),progress:0,status:"À faire",notes:taskNotes.trim()};persist(stops,[row,...tasks]);setTaskTitle("");setTaskNotes("")};
 const generateOT=(t:Task)=>{const marker="[EA_TASK_ID:"+t.id+"]";const legacyTitle="Entretien annuel – "+t.title;const existing=workOrders.find(o=>o.id==="EA-"+t.id||o.description?.includes(marker)||(o.title===legacyTitle&&o.equipmentId===t.targetId&&o.plannedDate===t.plannedDate));if(existing){if(!existing.description?.includes(marker))saveWorkOrder({...existing,description:marker+" "+(existing.description||"Tâche issue du programme d'entretien annuel.")});Alert.alert("OT déjà créé","Cette tâche possède déjà un ordre de travail : "+existing.number+". Aucun doublon n'a été créé.");return}const order:WorkOrder={id:"EA-"+t.id,number:"EA-"+t.id.slice(-8).toUpperCase(),equipmentId:t.targetId,title:legacyTitle,type:"Préventive",priority:"Haute",status:"À planifier",plannedDate:t.plannedDate,description:marker+" "+(t.notes||"Tâche issue du programme d'entretien annuel."),diagnosis:"",actionTaken:"",technician:"",laborHours:0,downtimeHours:t.plannedHours,partsCost:0,createdAt:localDateKey()};saveWorkOrder(order);Alert.alert("OT créé","Un seul OT a été créé pour cette tâche : "+order.number+".")};
 const removeStop=(id:string)=>persist(stops.filter(s=>s.id!==id),tasks);
 const updateTask=(t:Task,changes:Partial<Task>)=>{const next=tasks.map(x=>x.id===t.id?{...x,...changes}:x);persist(stops,next)};
 const year=new Date().getFullYear(),annual=tasks.filter(t=>t.plannedDate.startsWith(String(year))),done=annual.filter(t=>t.status==="Terminée").length;
 const endo=stops.filter(s=>s.kind==="Endogène").reduce((n,s)=>n+s.hours,0),exo=stops.filter(s=>s.kind==="Exogène").reduce((n,s)=>n+s.hours,0),planned=stops.filter(s=>s.kind==="Maintenance programmée").reduce((n,s)=>n+s.hours,0);
 const ganttWidth=12*58;
 return <View style={{gap:12}}>
  <Picker value={section} onChange={setSection} options={[{value:"Arrêts",label:"Arrêts"},{value:"Entretien annuel",label:"Entretien annuel"}]}/>
  {section==="Arrêts"?<>
   <SectionTitle title="Journal des arrêts indépendants" caption="Enregistre les arrêts sans créer d'ordre de travail. Les heures sont affectées à l'équipement, au bloc ou à l'usine."/>
   <Panel>
    <Text style={{color:C.deep,fontWeight:"800",fontSize:14}}>Nouvel arrêt</Text>
    <Field label="Rechercher un équipement ou un bloc" value={targetSearch} onChangeText={setTargetSearch} placeholder="Nom, repère ou bloc…"/>
    <Picker label="Périmètre concerné" value={target} onChange={setTarget} options={filterTargets(targetSearch)}/>
    <Picker label="Classification" value={kind} onChange={v=>setKind(v as StopKind)} options={[{value:"Endogène",label:"Endogène · panne interne"},{value:"Exogène",label:"Exogène · cause externe"},{value:"Maintenance programmée",label:"Maintenance programmée"}]}/>
    <Field label="Date (AAAA-MM-JJ)" value={date} onChangeText={setDate} placeholder="AAAA-MM-JJ"/>
    <Field label="Durée de l'arrêt (heures)" value={hours} onChangeText={setHours} keyboardType="decimal-pad"/>
    <Picker label="Motif de l’arrêt" value={reason} onChange={setReason} options={[{value:"",label:"Choisir un motif déjà saisi"},...Array.from(new Set(stops.map(s=>s.reason.trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b,"fr")).map(value=>({value,label:value})),{value:"__new__",label:"+ Ajouter un nouveau motif"}]}/>{reason==="__new__"?<Field label="Nouveau motif" value={newReason} onChangeText={setNewReason} placeholder="Ex. manque de brut, manque d’eau..."/>:null}
    <Field label="Observations (facultatif)" value={notes} onChangeText={setNotes} placeholder="Détails complémentaires"/>
    <Button label="Enregistrer l'arrêt" onPress={addStop}/>
   </Panel>
   <View style={{flexDirection:"row",gap:7,flexWrap:"wrap"}}>{[[ "Endogènes",endo],[ "Exogènes",exo],[ "Entretien",planned]].map(([label,value])=><View key={String(label)} style={{flexGrow:1,backgroundColor:C.pale,borderRadius:10,padding:10}}><Text style={{fontSize:11,color:C.muted}}>{label}</Text><Text style={{fontSize:18,fontWeight:"800",color:C.deep}}>{Number(value).toFixed(1)} h</Text></View>)}</View>
   {stops.length?stops.map(s=><Panel key={s.id}><Text style={{color:C.deep,fontWeight:"800"}}>{s.reason}</Text><Text style={{color:C.muted,fontSize:12}}>{targetName(s.targetId)} · {s.date} · {s.hours.toFixed(1)} h</Text><Text style={{color:s.kind==="Endogène"?C.red:s.kind==="Exogène"?C.blue:C.amber,fontWeight:"700",fontSize:12}}>{s.kind}</Text>{s.notes?<Text style={{color:C.muted,fontSize:12}}>{s.notes}</Text>:null}<Pressable onPress={()=>removeStop(s.id)}><Text style={{color:C.red,fontWeight:"700",textAlign:"right"}}>Supprimer</Text></Pressable></Panel>):<EmptyState title="Aucun arrêt enregistré" detail="Ajoute ici les arrêts sans ordre de travail."/ >}
  </>:<>
   <SectionTitle title="Programme d'entretien annuel" caption="Suivi détaillé des tâches, avancement, charge de travail et calendrier Gantt."/>
   <Panel>
    <Text style={{color:C.deep,fontWeight:"800",fontSize:14}}>Ajouter une tâche annuelle</Text>
    <Field label="Rechercher un équipement ou un bloc" value={taskTargetSearch} onChangeText={setTaskTargetSearch} placeholder="Nom, repère ou bloc…"/>
    <Picker label="Périmètre" value={taskTarget} onChange={setTaskTarget} options={filterTargets(taskTargetSearch)}/>
    <Field label="Tâche à réaliser" value={taskTitle} onChangeText={setTaskTitle} placeholder="Ex. révision réducteur, contrôle structure..."/>
    <Field label="Date de début planifiée (AAAA-MM-JJ)" value={taskDate} onChangeText={v=>{setTaskDate(v);if(taskEndDate<v)setTaskEndDate(v)}}/>
    <Field label="Date de fin planifiée (AAAA-MM-JJ)" value={taskEndDate} onChangeText={setTaskEndDate}/>
    <Field label="Durée prévue (heures)" value={taskHours} onChangeText={setTaskHours} keyboardType="decimal-pad"/>
    <Field label="Effectif prévu (personnes)" value={taskWorkforce} onChangeText={setTaskWorkforce} keyboardType="number-pad"/>
    <Field label="Consignes / remarques" value={taskNotes} onChangeText={setTaskNotes} placeholder="Travaux à réaliser, contraintes, sécurité..."/>
    <Button label="Ajouter au programme annuel" onPress={addTask}/>
   </Panel>
   <Panel><Text style={{color:C.muted,fontSize:12}}>Programme {year}</Text><Text style={{fontSize:22,fontWeight:"800",color:C.deep}}>{done}/{annual.length} tâches terminées</Text><Text style={{fontSize:12,color:C.muted}}>Heures prévues : {annual.reduce((n,t)=>n+t.plannedHours,0).toFixed(1)} h · Heures réalisées : {annual.reduce((n,t)=>n+(t.completedHours||0),0).toFixed(1)} h</Text><Text style={{fontSize:12,color:C.muted}}>Avancement moyen : {annual.length?Math.round(annual.reduce((n,t)=>n+(t.progress??(t.status==="Terminée"?100:0)),0)/annual.length):0}%</Text></Panel>
   <Panel>
    <SectionTitle title="Diagramme de Gantt annuel" caption="Chaque barre représente la période planifiée d'une tâche. Faites défiler horizontalement pour voir les 12 mois."/>
    <ScrollView horizontal showsHorizontalScrollIndicator>
     <View style={{width:ganttWidth}}>
      <View style={{flexDirection:"row",borderBottomWidth:1,borderColor:C.line,paddingBottom:7}}>{months.map((m,i)=><Text key={m} style={{width:58,textAlign:"center",fontSize:10,color:C.muted,fontWeight:"700"}}>{m}</Text>)}</View>
      {annual.map(t=>{const start=dateMonth(t.plannedDate),end=dateMonth(safeEnd(t));const startDay=dayOfMonth(t.plannedDate),endDay=dayOfMonth(safeEnd(t));const offset=start*58+(startDay-1)/31*58;const span=Math.max(12,(end*58+endDay/31*58)-offset);const progress=clamp(t.progress??(t.status==="Terminée"?100:0),0,100);return <View key={t.id} style={{height:42,justifyContent:"center",borderBottomWidth:1,borderColor:C.line}}><Text numberOfLines={1} style={{fontSize:9,color:C.muted,marginBottom:3}}>{t.title}</Text><View style={{height:12,backgroundColor:"#E8EFEC",borderRadius:6,overflow:"hidden"}}><View style={{position:"absolute",left:offset,width:span,height:12,backgroundColor:"#B7DCCF",borderRadius:6}}/><View style={{position:"absolute",left:offset,width:span*progress/100,height:12,backgroundColor:C.green,borderRadius:6}}/></View></View>})}
      {!annual.length?<Text style={{padding:12,color:C.muted}}>Aucune tâche planifiée pour {year}.</Text>:null}
     </View>
    </ScrollView>
    <Text style={{fontSize:10,color:C.muted}}>Vert foncé : avancement réalisé · Vert clair : durée restante planifiée.</Text>
   </Panel>
   {tasks.length?tasks.map(t=>{const progress=clamp(t.progress??(t.status==="Terminée"?100:0),0,100);return <Panel key={t.id}>
    <Text style={{color:C.deep,fontWeight:"800",fontSize:15}}>{t.title}</Text>
    <Text style={{color:C.muted,fontSize:12}}>{targetName(t.targetId)} · {t.plannedDate} → {safeEnd(t)} · {t.plannedHours.toFixed(1)} h prévues</Text>
    <View style={{height:9,backgroundColor:"#E8EFEC",borderRadius:6,overflow:"hidden",marginTop:7}}><View style={{height:9,width:progress+"%",backgroundColor:C.green,borderRadius:6}}/></View>
    <Text style={{fontSize:12,color:C.deep,fontWeight:"700"}}>Avancement : {progress}% · {Number(t.completedHours||0).toFixed(1)} h réalisées / {t.plannedHours.toFixed(1)} h prévues</Text>
    <Field label="Avancement (%)" value={String(progress)} onChangeText={v=>updateTask(t,{progress:clamp(num(v),0,100),status:num(v)>=100?"Terminée":num(v)>0?"En cours":"À faire"})} keyboardType="numeric"/>
    <Field label="Heures réalisées" value={String(t.completedHours||0)} onChangeText={v=>updateTask(t,{completedHours:num(v)})} keyboardType="decimal-pad"/>
    <Field label="Effectif mobilisé (personnes)" value={String(t.workforce??1)} onChangeText={v=>updateTask(t,{workforce:Math.floor(num(v))})} keyboardType="number-pad"/>
    <Field label="Remarques / causes de retard" value={t.notes||""} onChangeText={v=>updateTask(t,{notes:v})} placeholder="Ex. retard de livraison, manque de personnel..."/>
    <Picker label="Statut" value={t.status} onChange={v=>updateTask(t,{status:v as Task["status"],progress:v==="Terminée"?100:progress})} options={[{value:"À faire",label:"À faire"},{value:"En cours",label:"En cours"},{value:"Terminée",label:"Terminée"}]}/>
    <View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}><Button label="Générer OT" compact onPress={()=>generateOT(t)}/><Button label="Supprimer" compact tone="outline" onPress={()=>Alert.alert("Supprimer la tâche","Confirmer la suppression de cette tâche du programme annuel ?",[{text:"Annuler",style:"cancel"},{text:"Supprimer",style:"destructive",onPress:()=>persist(stops,tasks.filter(x=>x.id!==t.id))}])}/></View>
   </Panel>}) : <EmptyState title="Programme annuel vide" detail="Ajoute les opérations de maintenance planifiées pour l'année."/>}
  </>}
 </View>;
}
