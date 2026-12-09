from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr, Field

from ..core.config import settings
from ..services.mailer import MailerError, send_email, smtp_configured

router = APIRouter(prefix="/contact", tags=["contact"])


class ContactMessage(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    company: str = Field(default="", max_length=160)
    message: str = Field(..., min_length=10, max_length=5000)


@router.post("")
async def contact_sales(payload: ContactMessage):
    if not smtp_configured():
        raise HTTPException(
            status_code=400,
            detail="Email is not configured on this server yet. Email stepheniwewezinem@gmail.com directly.",
        )
    to = [settings.superadmin_email]
    company = (payload.company or "").strip()
    body = (
        f"Name: {payload.name.strip()}\n"
        f"Email: {payload.email}\n"
        f"Company: {company or '—'}\n\n"
        f"{payload.message.strip()}\n"
    )
    try:
        sent = send_email(
            subject=f"ProcureX contact from {payload.name.strip()}",
            body=body,
            to=to,
            from_name="ProcureX Contact",
        )
    except MailerError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from None
    return {"message": "Message sent", "to": sent}
