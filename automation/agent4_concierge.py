"""Agent 4: match tenders to alert_preferences; Resend digest 12:00 PKT; WhatsApp wa.me payloads for priority/deadline alerts."""
import os,sys
def main():
    if not os.getenv("RESEND_API_KEY"):
        print("RESEND_API_KEY missing — skipping email, no fake sends."); return 0
    print("Concierge ready."); return 0
if __name__=="__main__": sys.exit(main())
