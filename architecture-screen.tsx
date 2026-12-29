import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGmao } from "@/lib/gmao-store";
import { Button, C, ComboField, EmptyState, Field, FormModal, Page, Panel, Picker, SectionTitle } from "@/components/gmao-ui";

const KEY="prodgmao.plant-architecture.v2";
type Block={id:string;name:string;kind:"Commun"|"Chaîne"|"Atelier";chain:string;equipmentIds:string[]};
type Link={id:string;from:string;to:string;mode:"Série"|"Parallèle"};
type Data={blocks:Block[];links:Link[]};
const empty:Data={blocks:[],links:[]};
const makeId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

export default function ArchitectureScreen(){
 const {equipment}=useGmao();
 const [data,setData]=useState<Data>(empty),[ready,setReady]=useState(false);
 const [blockModal,setBlockModal]=useState(false),[linkModal,setLinkModal]=useState(false);
 const [name,setName]=useState(""),[kind,setKind]=useState<Block["kind"]>("Chaîne"),[chain,setChain]=useState("A");
 const [from,setFrom]=useState(""),[to,setTo]=useState(""),[mode,setMode]=useState<Link["mode"]>("Série");
 useEffect(()=>{AsyncStorage.getItem(KEY).then(raw=>{if(raw){try{const v=JSON.parse(raw);setData({blocks:Array.isArray(v.blocks)?v.blocks:[],links:Array.isArray(v.links)?v.links:[]})}catch{setData(empty)}}setReady(true)}).catch(()=>setReady(true))},[]);
 useEffect(()=>{if(ready)AsyncStorage.setItem(KEY,JSON.stringify(data)).catch(()=>undefined)},[data,ready]);
 const addBlock=()=>{if(!name.trim())return;setData(d=>({...d,blocks:[...d.blocks,{id:makeId(),name:name.trim(),kind,chain:kind==="Commun"?"Commun":chain,equipmentIds:[]}]}));setName("");setBlockModal(false)};
 const addLink=()=>{if(!from||!to||from===to)return;setData(d=>({...d,links:[...d.links,{id:makeId(),from,to,mode}]}));setLinkModal(false)};
 const assign=(blockId:string,value:string)=>{const item=equipment.find(e=>e.id===value);if(!item)return;setData(d=>({...d,blocks:d.blocks.map(b=>b.id===blockId&&!b.equipmentIds.includes(value)?{...b,equipmentIds:[...b.equipmentIds,value]}:b)}))};
 const blockName=(value:string)=>data.blocks.find(b=>b.id===value)?.name??"Bloc supprimé";
 if(!ready)return <Page title="Architecture" subtitle="Chargement des données locales…"><></></Page>;
 return <Page title="Architecture" subtitle="Organisation fonctionnelle de l’usine · stockage local">
  <Panel><Text style={{fontSize:16,fontWeight:"800",color:C.deep}}>Schéma de l’installation</Text><Text style={{fontSize:12,color:C.muted}}>Créer les blocs communs, puis les deux chaînes de production et leurs équipements. Les liaisons définissent les flux en série ou en parallèle.</Text><View style={{flexDirection:"row",gap:8,flexWrap:"wrap"}}><Button compact label="＋ Ajouter un bloc" onPress={()=>setBlockModal(true)}/><Button compact tone="outline" label="＋ Créer une liaison" onPress={()=>{setFrom(data.blocks[0]?.id??"");setTo(data.blocks[1]?.id??"");setLinkModal(true)}}/></View></Panel>
  {data.blocks.length===0?<EmptyState title="Aucun bloc défini" detail="Commencez par créer l’alimentation commune de l’usine, puis les chaînes A et B."/>:data.blocks.map((b,index)=><Panel key={b.id}><View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:8}}><View style={{flex:1}}><Text style={{fontSize:11,color:C.green,fontWeight:"800"}}>BLOC {index+1} · {b.kind.toUpperCase()}</Text><Text style={{fontSize:16,fontWeight:"800",color:C.deep}}>{b.name}</Text><Text style={{fontSize:12,color:C.muted}}>{b.chain}</Text></View><Text onPress={()=>setData(d=>({...d,blocks:d.blocks.filter(x=>x.id!==b.id),links:d.links.filter(x=>x.from!==b.id&&x.to!==b.id)}))} style={{color:C.red,fontWeight:"700"}}>Supprimer</Text></View>
   {b.equipmentIds.map(eid=><View key={eid} style={{flexDirection:"row",justifyContent:"space-between",paddingVertical:4}}><Text style={{fontSize:12,color:C.deep}}>• {equipment.find(e=>e.id===eid)?.name??"Équipement supprimé"}</Text><Text onPress={()=>setData(d=>({...d,blocks:d.blocks.map(x=>x.id===b.id?{...x,equipmentIds:x.equipmentIds.filter(id=>id!==eid)}:x)}))} style={{color:C.red,fontSize:11}}>Retirer</Text></View>)}
   <ComboField label="Ajouter un équipement du Parc" value="" onChangeText={v=>{const item=equipment.find(e=>!b.equipmentIds.includes(e.id)&&(e.name+(e.code?" · "+e.code:""))===v);if(item)assign(b.id,item.id)}} options={equipment.filter(e=>!b.equipmentIds.includes(e.id)).map(e=>e.name+(e.code?" · "+e.code:""))} placeholder="Choisir un équipement"/>
  </Panel>)}
  <Panel><SectionTitle title="Liaisons entre blocs" caption="Relations de procédé en série ou en parallèle"/>{data.links.length===0?<Text style={{fontSize:12,color:C.muted}}>Aucune liaison configurée.</Text>:data.links.map(l=><View key={l.id} style={{flexDirection:"row",justifyContent:"space-between",paddingVertical:7,borderTopWidth:1,borderTopColor:C.line,gap:8}}><Text style={{color:C.deep,fontSize:12,flex:1}}>{blockName(l.from)} → {blockName(l.to)} · {l.mode}</Text><Text onPress={()=>setData(d=>({...d,links:d.links.filter(x=>x.id!==l.id)}))} style={{color:C.red,fontSize:11}}>Retirer</Text></View>)}</Panel>
  <FormModal visible={blockModal} title="Créer un bloc" onClose={()=>setBlockModal(false)} onSave={addBlock}><Field label="Désignation du bloc" value={name} onChangeText={setName} placeholder="Alimentation commune…"/><Picker label="Nature" value={kind} onChange={setKind} options={[{value:"Commun",label:"Commun"},{value:"Chaîne",label:"Chaîne de production"},{value:"Atelier",label:"Atelier"}]}/>{kind!=="Commun"?<Picker label="Chaîne" value={chain} onChange={setChain} options={[{value:"A",label:"Chaîne A"},{value:"B",label:"Chaîne B"},{value:"Commun",label:"Autre / commun"}]}/>:null}</FormModal>
  <FormModal visible={linkModal} title="Créer une liaison" onClose={()=>setLinkModal(false)} onSave={addLink}><Picker label="Bloc amont" value={from} onChange={setFrom} options={data.blocks.map(b=>({value:b.id,label:b.name}))}/><Picker label="Bloc aval" value={to} onChange={setTo} options={data.blocks.map(b=>({value:b.id,label:b.name}))}/><Picker label="Relation" value={mode} onChange={setMode} options={[{value:"Série",label:"En série"},{value:"Parallèle",label:"En parallèle"}]}/></FormModal>
 </Page>;
}
