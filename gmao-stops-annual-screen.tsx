import React, { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGmao } from "@/lib/gmao-store";
import { localDateKey } from "@/lib/gmao";
import { C, Button, EmptyState, Field, Panel, Picker, SectionTitle } from "@/components/gmao-ui";
import type { WorkOrder } from "@/lib/gmao";

const KEY="prodgmao.gmao-stops.v1", ARCH="prodgmao.plant-architecture.v2";
type StopKind="Endogène"|"Exogène"|"Maintenance programmée";
type Stop={id:string;targetId:string;kind:StopKind;date:string;hours:number;reason:string;notes:string};
type Task={id:string;targetId:string;title:string;plannedDate:string;plannedHours:number;completedHours:number;status:"À faire"|"En cours"|"Terminée";notes:string};
type Block={id:string;name:string};
const mkid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=(v:string)=>Math.max(0,Number(v.replace(",","."))||0);
const input={backgroundColor:"#fff",borderWidth:1,borderColor:"#d9dfdc",borderRadius:9,padding:10,color:"#173b32",fontSize:14} as const;
export default function GmaoStopsAnnualScreen(){
 const {equipment,saveWorkOrder}=useGmao();
 const [blocks,setBlocks]=useState<Block[]>([]);
 const [stops,setStops]=useState<Stop[]>([]);
 const [tasks,setTasks]=useState<Task[]>([]);
 const [target,setTarget]=useState("plant"),[kind,setKind]=useState<StopKind>("Exogène"),[date,setDate]=useState(localDateKey()),[hours,setHours]=useState("1"),[reason,setReason]=useState(""),[newReason,setNewReason]=useState(""),[notes,setNotes]=useState("");
 const [taskTarget,setTaskTarget]=useState("plant"),[taskTitle,setTaskTitle]=useState(""),[taskDate,setTaskDate]=useState(localDateKey()),[taskHours,setTaskHours]=useState("0"),[taskNotes,setTaskNotes]=useState("");
 const [section,setSection]=useState<"Arrêts"|"Entretien annuel">("Arrêts");
 useEffect(()=>{let live=true;Promise.all([AsyncStorage.getItem(KEY),AsyncStorage.getItem(ARCH)]).then(([raw,arch])=>{if(!live)return;try{if(raw){const d=JSON.parse(raw);setStops(Array.isArray(d.stops)?d.stops:[]);setTasks(Array.isArray(d.tasks)?d.tasks:[])}}catch{}try{if(arch){const d=JSON.parse(arch);setBlocks(Array.isArray(d.blocks)?d.blocks:[])}}catch{}}).catch(()=>undefined);return()=>{live=false}},[]);
 const persist=(nextStops:Stop[],nextTasks:Task[])=>{setStops(nextStops);setTasks(nextTasks);AsyncStorage.setItem(KEY,JSON.stringify({stops:nextStops,tasks:nextTasks})).catch(()=>Alert.alert("Erreur","Impossible d'enregistrer localement."))};
 const targets=[{value:"plant",label:"Usine entière"},...blocks.map(b=>({value:"block:"+b.id,label:"Bloc · "+b.name})),...equipment.map(e=>({value:e.id,label:"Équipement · "+(e.code?e.code+" · ":"")+e.name}))];
 const targetName=(id:string)=>id==="plant"?"Usine entière":id.startsWith("block:")?blocks.find(b=>b.id===id.slice(6))?.name||"Bloc supprimé":equipment.find(e=>e.id===id)?.name||"Équipement supprimé";
 const addStop=()=>{const motif=(reason==="__new__"?newReason:reason).trim();if(!motif||motif==="__new__"||num(hours)<=0){Alert.alert("Informations manquantes","Choisis un motif existant ou saisis un nouveau motif, puis une durée supérieure à zéro.");return}const row:Stop={id:mkid(),targetId:target,kind,date,hours:num(hours),reason:motif,notes:notes.trim()};persist([row,...stops],tasks);setReason("");setNewReason("");setNotes("");setHours("1")};
 const addTask=()=>{if(!taskTitle.trim()){Alert.alert("Tâche manquante","Saisis le nom de la tâche.");return}const row:Task={id:mkid(),targetId:taskTarget,title:taskTitle.trim(),plannedDate:taskDate,plannedHours:num(taskHours),completedHours:0,status:"À faire",notes:taskNotes.trim()};persist(stops,[row,...tasks]);setTaskTitle("");setTaskNotes("")};
 const generateOT=(t:Task)=>{const order:WorkOrder={id:mkid(),number:"EA-"+Date.now().toString().slice(-6),equipmentId:t.targetId,title:"Entretien annuel – "+t.title,type:"Préventive",priority:"Haute",status:"À planifier",plannedDate:t.plannedDate,description:t.notes||"Tâche issue du programme d'entretien annuel.",diagnosis:"",actionTaken:"",technician:"",laborHours:0,downtimeHours:t.plannedHours,partsCost:0,createdAt:localDateKey()};saveWorkOrder(order);Alert.alert("OT créé","La tâche a été transférée dans les Ordres de travail.")};
 const removeStop=(id:string)=>persist(stops.filter(s=>s.id!==id),tasks);
 const updateTask=(t:Task,status:Task["status"])=>persist(stops,tasks.map(x=>x.id===t.id?{...x,status}:x));
 const year=new Date().getFullYear(),annual=tasks.filter(t=>t.plannedDate.startsWith(String(year))),done=annual.filter(t=>t.status==="Terminée").length;
 const endo=stops.filter(s=>s.kind==="Endogène").reduce((n,s)=>n+s.hours,0),exo=stops.filter(s=>s.kind==="Exogène").reduce((n,s)=>n+s.hours,0),planned=stops.filter(s=>s.kind==="Maintenance programmée").reduce((n,s)=>n+s.hours,0);
 return <View style={{gap:12}}>
  <Picker value={section} onChange={setSection} options={[{value:"Arrêts",label:"Arrêts"},{value:"Entretien annuel",label:"Entretien annuel"}]}/>
  {section==="Arrêts"?<>
   <SectionTitle title="Journal des arrêts indépendants" caption="Enregistre les arrêts sans créer d'ordre de travail. Les heures sont affectées à l'équipement, au bloc ou à l'usine."/>
   <Panel>
    <Text style={{color:C.deep,fontWeight:"800",fontSize:14}}>Nouvel arrêt</Text>
    <Picker label="Périmètre concerné" value={target} onChange={setTarget} options={targets}/>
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
   <SectionTitle title="Programme d'entretien annuel" caption="Prépare les tâches de révision, inspections et remplacements, puis génère un OT pour chaque intervention à exécuter."/>
   <Panel>
    <Text style={{color:C.deep,fontWeight:"800",fontSize:14}}>Ajouter une tâche annuelle</Text>
    <Picker label="Périmètre" value={taskTarget} onChange={setTaskTarget} options={targets}/>
    <Field label="Tâche à réaliser" value={taskTitle} onChangeText={setTaskTitle} placeholder="Ex. révision réducteur, contrôle structure..."/>
    <Field label="Date planifiée (AAAA-MM-JJ)" value={taskDate} onChangeText={setTaskDate}/>
    <Field label="Durée d'arrêt prévue (h)" value={taskHours} onChangeText={setTaskHours} keyboardType="decimal-pad"/>
    <Field label="Consignes / liste des travaux" value={taskNotes} onChangeText={setTaskNotes} placeholder="Contrôles, pièces, sécurité..."/>
    <Button label="Ajouter au programme annuel" onPress={addTask}/>
   </Panel>
   <Panel><Text style={{color:C.muted,fontSize:12}}>Programme {year}</Text><Text style={{fontSize:22,fontWeight:"800",color:C.deep}}>{done}/{annual.length} tâches terminées</Text><Text style={{fontSize:12,color:C.muted}}>Arrêts prévus : {annual.reduce((n,t)=>n+t.plannedHours,0).toFixed(1)} h</Text></Panel>
   {tasks.length?tasks.map(t=><Panel key={t.id}><Text style={{color:C.deep,fontWeight:"800"}}>{t.title}</Text><Text style={{color:C.muted,fontSize:12}}>{targetName(t.targetId)} · {t.plannedDate} · {t.plannedHours.toFixed(1)} h prévues</Text><Text style={{color:C.muted,fontSize:12}}>{t.status}</Text>{t.notes?<Text style={{color:C.muted,fontSize:12}}>{t.notes}</Text>:null}<View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}><Button label="Générer OT" compact onPress={()=>generateOT(t)}/><Button label="En cours" compact tone="outline" onPress={()=>updateTask(t,"En cours")}/><Button label="Terminée" compact tone="outline" onPress={()=>updateTask(t,"Terminée")}/><Button label="Supprimer" compact tone="outline" onPress={()=>persist(stops,tasks.filter(x=>x.id!==t.id))}/></View></Panel>):<EmptyState title="Programme annuel vide" detail="Ajoute les opérations de maintenance planifiées pour l'année."/ >}
  </>}
 </View>;
}
