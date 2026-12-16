"use client";
import {useEffect,useRef} from "react";
import {EditorState,Transaction} from "@codemirror/state";
import {EditorView,keymap,lineNumbers,highlightActiveLine} from "@codemirror/view";
import {defaultKeymap,history,historyKeymap} from "@codemirror/commands";
import {parse,selectedAt,type Label} from "../lib/program.ts";

type Props={text:string;active:Label;onType:(text:string)=>void;onPick:(id:Label)=>void};

export function Source(props:Props){
  const parent=useRef<HTMLDivElement>(null);
  const instance=useRef<EditorView|null>(null);
  const latest=useRef(props);
  useEffect(()=>{latest.current=props});
  useEffect(()=>{
    const view=new EditorView({
      parent:parent.current!,
      state:EditorState.create({
        doc:latest.current.text,
        extensions:[
          lineNumbers(),history(),keymap.of([...defaultKeymap,...historyKeymap]),
          EditorView.contentAttributes.of({"aria-label":"Section source",spellcheck:"false"}),
          highlightActiveLine(),
          EditorView.theme({
            "&":{fontSize:"13px",color:"#1a3652",backgroundColor:"#f8fafc"},
            ".cm-gutters":{backgroundColor:"#f1f5f8",color:"#607893",borderRight:"1px solid #e0e6ed"},
            ".cm-content":{fontFamily:"Consolas, monospace",lineHeight:"1.75",padding:"10px 5px"},
            ".cm-activeLine":{backgroundColor:"#dcecf5"},
            ".cm-lineNumbers .cm-gutterElement":{padding:"0 7px 0 10px"},
            ".cm-scroller":{overflow:"auto",maxHeight:"230px"},
            ".cm-line":{paddingLeft:"9px"},
            "&.cm-focused":{outline:"2px solid #20837d",outlineOffset:"-2px"}
          }),
          EditorView.updateListener.of(change=>{
            if(change.docChanged)latest.current.onType(change.state.doc.toString());
            if(change.selectionSet||change.docChanged){
              const parsed=parse(change.state.doc.toString());
              if(!parsed.ok)return;
              const pick=selectedAt(parsed.scene,change.state.selection.main.head);
              if(pick)latest.current.onPick(pick);
            }
          })
        ]
      })
    });
    instance.current=view;
    return ()=>{view.destroy();instance.current=null};
  },[]);
  useEffect(()=>{
    const view=instance.current;
    if(!view)return;
    const before=view.state.doc.toString(),after=props.text;
    if(before===after)return;
    // Patch only the changed range to preserve history and the editor's selection.
    let from=0;
    while(from<before.length&&from<after.length&&before[from]===after[from])from++;
    let tail=0;
    while(tail<Math.min(before.length,after.length)-from&&
      before[before.length-tail-1]===after[after.length-tail-1])tail++;
    view.dispatch({changes:{from,to:before.length-tail,insert:after.slice(from,after.length-tail)}});
  },[props.text]);
  useEffect(()=>{
    const view=instance.current;
    if(!view)return;
    const p=parse(view.state.doc.toString());
    if(!p.ok)return;
    const row=p.scene.blocks.find(b=>b.id===props.active)!.row;
    if(selectedAt(p.scene,view.state.selection.main.head)===props.active)return;
    view.dispatch({selection:{anchor:row.from},scrollIntoView:true,annotations:Transaction.addToHistory.of(false)});
  },[props.active]);
  return <div className="source" ref={parent}/>;
}
