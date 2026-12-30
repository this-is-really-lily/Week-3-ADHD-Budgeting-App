import { BILL_NOTES, isBillNote } from "@/lib/bills/notes";
import BillNoteMessage from "./BillNoteMessage";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** "Added." and other short notes after a change, with Undo for "Not a bill." */
export default async function BillNoteAlert({ searchParams }: Props) {
  const { note, bill } = await searchParams;
  if (!isBillNote(note)) return null;
  const billId = typeof bill === "string" ? bill : undefined;
  return (
    <BillNoteMessage
      // A new answer gives a new message, even when the words are the same.
      key={`${note}:${billId}`}
      text={BILL_NOTES[note]}
      undoId={note === "not-a-bill" ? billId : undefined}
    />
  );
}
