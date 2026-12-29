import Alert from "@mui/material/Alert";
import { readNote } from "@/lib/transactions/notes";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** "Added to your list." and other short notes after a change. */
export default async function TransactionNoteAlert({ searchParams }: Props) {
  const text = readNote((await searchParams).note);
  return text ? (
    <Alert severity="success" role="status">
      {text}
    </Alert>
  ) : null;
}
