import Alert, { type AlertColor } from "@mui/material/Alert";

type QueryNoticeProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  param: string;
  value: string;
  message: string;
  severity?: AlertColor;
};

/**
 * Shows a short note when the address has a flag like "?signedOut=1".
 * Reading the address happens per visit, so pages wrap this in <Suspense>.
 */
export default async function QueryNotice({
  searchParams,
  param,
  value,
  message,
  severity = "info",
}: QueryNoticeProps) {
  const params = await searchParams;
  if (params[param] !== value) return null;
  // role="status": screen readers read it politely, without interrupting,
  // because it's information, not a problem to fix.
  return (
    <Alert severity={severity} role="status">
      {message}
    </Alert>
  );
}
