"use client";
import {ErrorState} from "@/components/States";
export default function Error({error,reset}:{error:Error;reset:()=>void}){return <main className="max-w-3xl mx-auto px-4 py-16"><ErrorState text={error.message||"Unexpected error"} retry={reset}/></main>}
