"use client";

import {createElement, useEffect} from "react";

// The range and its label stay in light DOM. A delayed JS bundle never
// replaces the original input or resets focus during hydration.
export function installStepper() {
  if (customElements.get("slice-stepper")) return;

  class SliceStepper extends HTMLElement {
    private watch = new MutationObserver(() => this.refresh());
    private lower: HTMLButtonElement;
    private raise: HTMLButtonElement;

    constructor() {
      super();
      const root = this.attachShadow({mode:"open"});
      const style = document.createElement("style");
      style.textContent = [
        ":host{display:flex;align-items:center;gap:10px}",
        "::slotted(input){min-width:0;flex:1;height:40px}",
        "button{border:1px solid #367e78;border-radius:8px;background:#f3faf8;",
        "color:#06534d;min-width:40px;height:40px;font:600 22px system-ui;cursor:pointer}",
        "button:hover{background:#deefeb}",
        "button[aria-disabled=true]{color:#58706e;border-color:#92a7a4;cursor:default}",
        "button:focus-visible{outline:3px solid #005850;outline-offset:3px}",
        "@media(forced-colors:active){button:focus-visible{outline-color:Highlight}}"
      ].join("");
      const make = (step:-1|1, label:string) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = step === 1 ? "+" : "−";
        button.setAttribute("aria-label",label);
        button.addEventListener("click", () => this.move(step));
        return button;
      };
      this.lower = make(-1,"Lower slice by one centimeter");
      this.raise = make(1,"Raise slice by one centimeter");
      const slot = document.createElement("slot");
      slot.addEventListener("slotchange",() => this.refresh());
      root.append(style,this.lower,slot,this.raise);
    }

    connectedCallback() {
      this.watch.observe(this,{childList:true,subtree:true,attributes:true,
        attributeFilter:["value","min","max","disabled","type"]});
      this.addEventListener("input",this.refresh);
      this.refresh();
    }
    disconnectedCallback() {
      this.watch.disconnect();
      this.removeEventListener("input",this.refresh);
    }
    private get range() {
      return this.querySelector<HTMLInputElement>(":scope > input[type=range]");
    }
    // Keep focus on a limit button when it becomes unavailable.
    private refresh = () => {
      const r = this.range;
      this.lower.setAttribute("aria-disabled",String(!r || r.disabled || r.valueAsNumber <= Number(r.min || 0)));
      this.raise.setAttribute("aria-disabled",String(!r || r.disabled || r.valueAsNumber >= Number(r.max || 100)));
    };
    private move(step:-1|1) {
      const r = this.range;
      if (!r || r.disabled || r.step === "any") return;
      const before = r.value;
      if (step === 1) r.stepUp();
      else r.stepDown();
      if (before === r.value) return;
      r.dispatchEvent(new Event("input",{bubbles:true,composed:true}));
      r.dispatchEvent(new Event("change",{bubbles:true}));
    }
  }
  customElements.define("slice-stepper",SliceStepper);
}

export function HeightControl({cm,change}:{cm:number;change:(cm:number)=>void}) {
  useEffect(installStepper,[]);
  return createElement("slice-stepper",null,
    <input type="range" min="0" max="300" step="1" id="height" value={cm}
      aria-valuetext={cm + (cm === 1 ? " centimeter" : " centimeters")}
      onInput={event=>change(event.currentTarget.valueAsNumber)}/>);
}
