import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

// The plain-words privacy screen text (task 6.2.1). Wording approved Dec 11, 2026.
const SECTIONS = [
  {
    heading: "What we save",
    text: "Your email and password (the password is scrambled so no one can read it), the money details you type in, and your settings, like your time zone.",
  },
  {
    heading: "Why we save it",
    text: "Only to work out what's safe to spend and to remind you about bills.",
  },
  {
    heading: "Who can see it",
    text: "Other people using the app can't see your information. As this is a class project, the person running the app can see the database, which is another reason to use made-up details.",
  },
  {
    heading: "What we don't do",
    text: "We never connect to your bank, sell your data, or show ads. We use one cookie, only to keep you signed in.",
  },
  {
    heading: "This is a class project",
    text: "Please use made-up money details, not real ones.",
  },
  {
    heading: "Your choices",
    text: "Soon you'll be able to download or delete everything under More → Your data.",
  },
] as const;

export const NOT_FINANCIAL_ADVICE =
  "Safe to Spend helps you see your money. It isn't financial advice.";

export default function PrivacyContent() {
  return (
    <Stack spacing={2.5}>
      {SECTIONS.map((section) => (
        <section key={section.heading}>
          <Typography variant="h6" component="h2" gutterBottom>
            {section.heading}
          </Typography>
          <Typography>{section.text}</Typography>
        </section>
      ))}
      <Typography sx={{ fontWeight: 600 }}>{NOT_FINANCIAL_ADVICE}</Typography>
    </Stack>
  );
}
