import Box from "@mui/material/Box";
import BottomNav from "@/components/app/BottomNav";

// The frame for every signed-in screen: the page, then the bottom menu.
// Space at the bottom keeps the menu from covering the page.
export default function SignedInLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Box sx={{ pb: 10 }}>{children}</Box>
      <BottomNav />
    </>
  );
}
