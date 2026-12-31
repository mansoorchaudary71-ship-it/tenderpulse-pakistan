"use client";
import {ErrorState} from "@/components/States";
export default function Error({error,reset}:{error:Error;reset:()=>void}){return <ErrorState text={error.message||"Unexpected error"} retry={reset}/>}
