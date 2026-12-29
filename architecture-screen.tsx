import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGmao } from "@/lib/gmao-store";
import { Button, C, ComboField, EmptyState, Field, FormModal, Page, Panel, Picker, SectionTitle } from "@/components/gmao-ui";

const KEY="prodgmao.plant-architecture.v2";
type Block={id:string;name:string;kind:string;equipmentIds:string[]};
type Link={id:string;from:string;to:string;mode:"Série"|"Parallèle"};
type Data={blocks:Block[];links:Link[]};
const empty:Data={blocks:[],links:[]};
const makeId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

export default function ArchitectureScreen(){
 const {equipment}=useGmao();
 const [data,setData]=useState<Data>(empty),[ready,setReady]=useState(false);
 const [blockModal,setBlockModal]=useState(false),[linkModal,setLinkModal]=useState(false);
 const [name,setName]=useState(""),[kind,setKind]=useState("Production"),[customKind,setCustomKind]=useState(""),[equipmentSearch,setEquipmentSearch]=useState<Record<string,string>>({});
 const [from,setFrom]=useState(""),[to,setTo]=useState(""),[mode,setMode]=useState<Link["mode"]>("Série");
 useEffect(()=>{AsyncStorage.getItem(KEY).then(raw=>{if(raw){try{const v=JSON.parse(raw);setData({blocks:Array.isArray(v.blocks)?v.blocks.map((b:any)=>({...b,kind:b.kind==="Chaîne"||b.kind==="Commun"?"Production":b.kind??"Production",equipmentIds:Array.isArray(b.equipmentIds)?b.equipmentIds:[]})):[],links:Array.isArray(v.links)?v.links:[]})}catch{setData(empty)}}setReady(true)}).catch(()=>setReady(true))},[]);
 useEffect(()=>{if(ready)AsyncStorage.setItem(KEY,JSON.stringify(data)).catch(()=>undefined)},[data,ready]);
 const addBlock=()=>{const nature=kind==="Autre"?customKind.trim():""+kind;if(!name.trim()||!nature)return;setData(d=>({...d,blocks:[...d.blocks,{id:makeId(),name:name.trim(),kind:nature,equipmentIds:[]}]}));setName("");setCustomKind("");setKind("Production");setBlockModal(false)};
 const addLink=()=>{if(!from||!to||from===to)return;setData(d=>({...d,links:[...d.links,{id:makeId(),from,to,mode}]}));setLinkModal(false)};
 const assign=(blockId:string,value:string)=>{const item=equipment.find(e=>e.id===value);if(!item)return;setData(d=>({...d,blocks:d.blocks.map(b=>b.id===blockId&&!b.equipmentIds.includes(value)?{...b,equipmentIds:[...b.equipmentIds,value]}:b)}))};
 const blockName=(value:string)=>data.blocks.find(b=>b.id===value)?.name??"Bloc supprimé";
 if(!ready)return <Page title="Architecture" subtitle="Chargement des données locales…"><></></Page>;
 return <Page title="Architecture" subtitle="Organisation fonctionnelle de l’usine · stockage local">
  <Panel><Text style={{fontSize:16,fontWeight:"800",color:C.deep}}>Schéma de l’installation</Text><Text style={{fontSize:12,color:C.muted}}>Créer les blocs de production et les ateliers, puis associer les équipements du Parc. Les liaisons définissent les flux en série ou en parallèle.</Text><View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}><Button compact label="＋ Ajouter un bloc" onPress={()=>setBlockModal(true)}/><Button compact tone="outline" label="＋ Créer une liaison" onPress={()=>{setFrom(data.blocks[0]?.id??"");setTo(data.blocks[1]?.id??"");setLinkModal(true)}}/></View></Panel>
  {data.blocks.length===0?<EmptyState title="Aucun bloc défini" detail="Commencez par créer vos blocs de production ou vos ateliers."/>:data.blocks.map((b,index)=><Panel key={b.id}><View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:8}}><View style={{flex:1}}><Text style={{fontSize:11,color:C.green,fontWeight:"800"}}>BLOC {index+1} · {b.kind.toUpperCase()}</Text><Text style={{fontSize:16,fontWeight:"800",color:C.deep}}>{b.name}</Text></View><Text onPress={()=>setData(d=>({...d,blocks:d.blocks.filter(x=>x.id!==b.id),links:d.links.filter(x=>x.from!==b.id&&x.to!==b.id)}))} style={{color:C.red,fontWeight:"700"}}>Supprimer</Text></View>
   {b.equipmentIds.map(eid=><View key={eid} style={{flexDirection:"row",justifyContent:"space-between",paddingVertical:4}}><Text style={{fontSize:12,color:C.deep}}>• {equipment.find(e=>e.id===eid)?.name??"Équipement supprimé"}</Text><Text onPress={()=>setData(d=>({...d,blocks:d.blocks.map(x=>x.id===b.id?{...x,equipmentIds:x.equipmentIds.filter(id=>id!==eid)}:x)}))} style={{color:C.red,fontSize:11}}>Retirer</Text></View>)}
   <Field label="Rechercher / saisir le nom d’un équipement" value={equipmentSearch[b.id]??""} onChangeText={v=>setEquipmentSearch(s=>({...s,[b.id]:v}))} placeholder="Tapez le nom ou le repère…"/>{equipment.filter(e=>!b.equipmentIds.includes(e.id)&&(!equipmentSearch[b.id]?.trim()||`${e.name} ${e.code??""} ${e.category??""}`.toLowerCase().includes(equipmentSearch[b.id].toLowerCase()))).slice(0,8).map(e=><Text key={e.id} onPress={()=>{assign(b.id,e.id);setEquipmentSearch(s=>({...s,[b.id]:""}))}} style={{paddingVertical:7,paddingHorizontal:9,color:C.green,fontSize:12,borderBottomWidth:1,borderBottomColor:C.line}}>{e.name}{e.code?" · "+e.code:""}  ＋ Ajouter</Text>)}
  </Panel>)}
  <Panel><SectionTitle title="Liaisons entre blocs" caption="Relations de procédé en série ou en parallèle"/>{data.links.length===0?<Text style={{fontSize:12,color:C.muted}}>Aucune liaison configurée.</Text>:data.links.map(l=><View key={l.id} style={{flexDirection:"row",justifyContent:"space-between",paddingVertical:7,borderTopWidth:1,borderTopColor:C.line,gap:8}}><Text style={{color:C.deep,fontSize:12,flex:1}}>{blockName(l.from)} → {blockName(l.to)} · {l.mode}</Text><Text onPress={()=>setData(d=>({...d,links:d.links.filter(x=>x.id!==l.id)}))} style={{color:C.red,fontSize:11}}>Retirer</Text></View>)}</Panel>
  <FormModal visible={blockModal} title="Créer un bloc" onClose={()=>setBlockModal(false)} onSave={addBlock}><Field label="Désignation du bloc" value={name} onChangeText={setName} placeholder="Ex. Lavage, séchage…"/><Picker label="Nature" value={kind} onChange={setKind} options={[{value:"Production",label:"Production"},{value:"Atelier",label:"Atelier"},{value:"Autre",label:"Autre nature"}]}/>{kind==="Autre"?<Field label="Nouvelle nature" value={customKind} onChangeText={setCustomKind} placeholder="Saisir une nature…"/>:null}</FormModal>
  <FormModal visible={linkModal} title="Créer une liaison" onClose={()=>setLinkModal(false)} onSave={addLink}><Picker label="Bloc amont" value={from} onChange={setFrom} options={data.blocks.map(b=>({value:b.id,label:b.name}))}/><Picker label="Bloc aval" value={to} onChange={setTo} options={data.blocks.map(b=>({value:b.id,label:b.name}))}/><Picker label="Relation" value={mode} onChange={setMode} options={[{value:"Série",label:"En série"},{value:"Parallèle",label:"En parallèle"}]}/></FormModal>
 </Page>;
}
