import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { formatDate } from "@/lib/dates";
import { formatCents } from "@/lib/money/format";
import type { SafeToSpend, UpcomingCharge } from "@/lib/safe-to-spend/calculate";

type Ready = Extract<SafeToSpend, { status: "ready" }>;

/** The person's own amounts, line by line (task 1.2.2). */
export default function WorkedOutSteps({ result }: { result: Ready }) {
  const { steps, untilPaydayCents, perDayCents } = result;
  return (
    <>
      <section>
        <Typography id="until-payday" variant="h6" component="h2" gutterBottom>
          Until payday
        </Typography>
        <Typography>
          We start with what you have, then take out bills due before payday and your savings.
        </Typography>
        <Table aria-labelledby="until-payday" size="small" sx={{ mt: 1 }}>
          <TableBody>
            <Line
              label="In your account"
              note={`You told us on ${formatDate(steps.balanceAsOf)}`}
              cents={steps.balanceCents}
            />
            {steps.moneyInCents > 0 ? (
              <Line label="Money in since then" cents={steps.moneyInCents} sign="+" />
            ) : null}
            {steps.moneyOutCents > 0 ? (
              <Line label="Money out since then" cents={steps.moneyOutCents} sign="−" />
            ) : null}
            {steps.charges.map((charge, index) => (
              <Line
                key={index}
                label={charge.name}
                note={describeCharge(charge)}
                cents={charge.amountCents}
                sign="−"
              />
            ))}
            <Line label="Savings set aside" cents={steps.savingsCents} sign="−" />
            <Line label="Until payday" cents={untilPaydayCents} isTotal />
          </TableBody>
        </Table>
      </section>
      <section>
        <Typography variant="h6" component="h2" gutterBottom>
          Per day
        </Typography>
        <Typography>
          <Amount cents={untilPaydayCents} /> ÷ {steps.daysLeft} {steps.daysLeft === 1 ? "day" : "days"} until
          payday ({formatDate(steps.payday)}) ={" "}
          <strong>
            <Amount cents={perDayCents} />
          </strong>
        </Typography>
        <Typography color="text.secondary">
          {untilPaydayCents < 0
            ? "When this is below zero, Home shows $0.00."
            : "We round down to the cent, so it never shows more than is safe."}
        </Typography>
      </section>
    </>
  );
}

/** Keeps a minus sign on the same line as its number. */
function Amount({ cents }: { cents: number }) {
  return (
    <Box component="span" sx={{ whiteSpace: "nowrap" }}>
      {formatCents(cents)}
    </Box>
  );
}

function describeCharge(charge: UpcomingCharge): string {
  const date = formatDate(charge.date);
  if (charge.kind === "subscription") {
    return charge.isOverdue ? `Subscription, charged ${date}` : `Subscription, charges ${date}`;
  }
  return charge.isOverdue ? `Was due ${date}, not marked paid yet` : `Bill, due ${date}`;
}

type LineProps = { label: string; note?: string; cents: number; sign?: "+" | "−"; isTotal?: boolean };

function Line({ label, note, cents, sign, isTotal = false }: LineProps) {
  const weight = isTotal ? 700 : 400;
  return (
    <TableRow>
      <TableCell component="th" scope="row" sx={{ px: 0, fontSize: "1rem", fontWeight: weight, overflowWrap: "anywhere" }}>
        {label}
        {note ? (
          <Typography component="span" variant="body2" color="text.secondary" sx={{ display: "block" }}>
            {note}
          </Typography>
        ) : null}
      </TableCell>
      <TableCell align="right" sx={{ px: 0, fontSize: "1rem", fontWeight: weight, whiteSpace: "nowrap", verticalAlign: "top" }}>
        {sign ? `${sign} ` : ""}
        {formatCents(cents)}
      </TableCell>
    </TableRow>
  );
}
