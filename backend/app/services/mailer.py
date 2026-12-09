import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr
from typing import Iterable, Optional, Sequence, Tuple

from ..core.config import settings

Attachment = Tuple[str, bytes, str]


class MailerError(RuntimeError):
    pass


def _clean(value: Optional[str]) -> str:
    return (value or "").strip()


def _emails(values: Optional[Iterable[str]]) -> list[str]:
    seen = set()
    out: list[str] = []
    for item in values or []:
        email = _clean(str(item)).lower()
        if "@" not in email or email in seen:
            continue
        seen.add(email)
        out.append(email)
    return out


def smtp_from_email() -> str:
    return _clean(settings.SMTP_FROM_EMAIL) or _clean(settings.SMTP_USER)


def smtp_configured() -> bool:
    return bool(_clean(settings.SMTP_HOST) and smtp_from_email())


def send_email(
    *,
    subject: str,
    body: str,
    to: Sequence[str],
    cc: Optional[Sequence[str]] = None,
    from_name: Optional[str] = None,
    attachments: Optional[Sequence[Attachment]] = None,
) -> list[str]:
    host = _clean(settings.SMTP_HOST)
    sender = smtp_from_email()
    if not host or not sender:
        raise MailerError(
            "Email is not configured. Add SMTP_HOST, SMTP_FROM_EMAIL, and SMTP_PASSWORD to backend/.env, then restart the API."
        )
    recipients = _emails(to)
    copies = _emails(cc)
    if not recipients:
        raise MailerError("Add at least one recipient email before sending.")

    msg = EmailMessage()
    sender_name = _clean(from_name) or _clean(getattr(settings, "SMTP_FROM_NAME", None)) or "ProcureX"
    msg["Subject"] = subject
    msg["From"] = formataddr((sender_name, sender))
    msg["To"] = ", ".join(recipients)
    if copies:
        msg["Cc"] = ", ".join(copies)
    msg.set_content(body)

    for filename, data, mime in attachments or []:
        maintype, _, subtype = (mime or "application/octet-stream").partition("/")
        msg.add_attachment(
            data,
            maintype=maintype or "application",
            subtype=subtype or "octet-stream",
            filename=filename,
        )

    port = int(settings.SMTP_PORT or 587)
    user = _clean(settings.SMTP_USER) or ("resend" if "resend.com" in host else sender)
    password = _clean(settings.SMTP_PASSWORD or getattr(settings, "RESEND_API_KEY", None)).replace(" ", "")
    if user and not password:
        if "resend.com" in host:
            raise MailerError(
                "Resend API key is missing. Create one at https://resend.com/api-keys, set RESEND_API_KEY in backend/.env, then restart the API."
            )
        raise MailerError(
            "SMTP_PASSWORD is missing. Add it to backend/.env, then restart the API."
        )

    context = ssl.create_default_context()
    try:
        if port == 465:
            server = smtplib.SMTP_SSL(host, port, timeout=30, context=context)
        else:
            server = smtplib.SMTP(host, port, timeout=30)
            server.ehlo()
            server.starttls(context=context)
            server.ehlo()
        with server:
            if password:
                server.login(user, password)
            server.send_message(msg, from_addr=sender, to_addrs=recipients + copies)
    except MailerError:
        raise
    except smtplib.SMTPAuthenticationError:
        if "resend.com" in host:
            raise MailerError(
                "Resend rejected the SMTP login. Check RESEND_API_KEY, and send From a verified Resend domain (onboarding@resend.dev is only for tests)."
            ) from None
        raise MailerError(
            "SMTP login failed. Check SMTP_USER and SMTP_PASSWORD."
        ) from None
    except (smtplib.SMTPException, OSError, TimeoutError) as exc:
        text = str(exc)
        if "only send testing emails" in text.lower() or "verify a domain" in text.lower():
            raise MailerError(
                "Resend test mode can only email clemxbanking@gmail.com. To send to customers, verify a domain at resend.com/domains, then tell ProcureX the From address (for example quotes@yourdomain.com)."
            ) from None
        raise MailerError(f"Could not send that email: {exc}") from exc
    return recipients
