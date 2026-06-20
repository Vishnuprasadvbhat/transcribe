import os
import httpx
from fastapi import HTTPException
from dotenv import load_dotenv

load_dotenv()

class EmailDeliveryService:
    def __init__(self):
        self.google_client_id = os.getenv("GOOGLE_CLIENT_ID")
        self.google_client_secret = os.getenv("GOOGLE_CLIENT_SECRET")
        self.ms_client_id = os.getenv("MS_CLIENT_ID")
        self.ms_client_secret = os.getenv("MS_CLIENT_SECRET")

    async def send_via_google(self, access_token: str, to_email: str, subject: str, markdown_content: str):
        """
        Sends an email using the Gmail API. Requires a valid user access_token.
        """
        # Gmail API requires a raw base64url encoded string.
        # For a production app, you would use Python's email.message.EmailMessage
        # to construct this properly with text/html content types.
        import base64
        from email.message import EmailMessage

        msg = EmailMessage()
        msg.set_content(markdown_content)
        msg['To'] = to_email
        msg['Subject'] = subject

        raw_message = base64.urlsafe_b64encode(msg.as_bytes()).decode('utf-8')

        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
                headers={"Authorization": f"Bearer {access_token}"},
                json={"raw": raw_message}
            )

            if response.status_code != 200:
                raise HTTPException(status_code=500, detail=f"Google Mail failed: {response.text}")
            
            return {"status": "success", "provider": "google"}

    async def send_via_microsoft(self, access_token: str, to_email: str, subject: str, markdown_content: str):
        """
        Sends an email using the Microsoft Graph API. Requires a valid user access_token.
        """
        email_payload = {
            "message": {
                "subject": subject,
                "body": {
                    "contentType": "Text", # Change to HTML if parsing the markdown
                    "content": markdown_content
                },
                "toRecipients": [
                    {
                        "emailAddress": {
                            "address": to_email
                        }
                    }
                ]
            },
            "saveToSentItems": "true"
        }

        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://graph.microsoft.com/v1.0/me/sendMail",
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Content-Type": "application/json"
                },
                json=email_payload
            )

            if response.status_code != 202:
                raise HTTPException(status_code=500, detail=f"Microsoft Mail failed: {response.text}")
            
            return {"status": "success", "provider": "microsoft"}