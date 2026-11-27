import "@/shared/server-only";
import nodemailer from "nodemailer";
import { serverConfig } from "@/shared/config";

export async function sendAccountEmail(to: string, subject: string, url: string): Promise<void> {
  const config = serverConfig();
  const link = new URL(url);
  if (link.origin !== new URL(config.BETTER_AUTH_URL).origin) throw new Error("Unexpected account link origin");
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    requireTLS: config.NODE_ENV === "production" && config.SMTP_PORT !== 465,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  await transport.sendMail({ from: config.EMAIL_FROM, to, subject, text: `Acesse o link para continuar: ${url}` });
}
