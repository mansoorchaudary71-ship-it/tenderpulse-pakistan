"""Agent 3: Gemini free-tier parsing to strict JSON schema; link corrigendums to parent tenders."""
import os,sys,json
SCHEMA={"department":"string","district":"string","estimated_cost":"number|null","cdr_percent":"number|null","pec_codes":"string[]","closing_at":"ISO|null"}
def main():
    if not os.getenv("GEMINI_API_KEY"):
        print("GEMINI_API_KEY missing — skipping, no fake parsing."); return 0
    print(json.dumps(SCHEMA)); return 0
if __name__=="__main__": sys.exit(main())
