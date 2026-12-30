import type {Metadata} from "next";
import "bootstrap/dist/css/bootstrap-utilities.min.css";
import "./style.css";
export const metadata:Metadata={title:"Section Studio | ScanSim",description:"Explore an interactive slice through a room of synthetic solids."};
export default function Root({children}:{children:React.ReactNode}){
  return <html lang="en"><body>{children}</body></html>;
}
