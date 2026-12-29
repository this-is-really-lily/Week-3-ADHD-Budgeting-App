"use client";

import Button from "@mui/material/Button";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { useId, useState } from "react";
import { CATEGORIES } from "@/lib/categories/rules";

type CategoryPickerProps = {
  buttonId: string;
  /** What the entry was for, so screen readers know which one this changes. */
  entryName: string;
  category: string;
  onPick: (category: string) => void;
};

/** An entry's category as a button. Tap it, then tap the right one. */
export default function CategoryPicker({ buttonId, entryName, category, onPick }: CategoryPickerProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const isOpen = anchor !== null;

  return (
    <>
      <Button
        id={buttonId}
        variant="outlined"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        aria-label={`${category}, change category for ${entryName}`}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ minHeight: 44, borderRadius: 6, textTransform: "none", whiteSpace: "nowrap" }}
      >
        {category}
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={isOpen}
        onClose={() => setAnchor(null)}
        slotProps={{ list: { "aria-labelledby": buttonId } }}
      >
        {CATEGORIES.map((option) => (
          <MenuItem
            key={option}
            selected={option === category}
            sx={{ minHeight: 44 }}
            onClick={() => {
              setAnchor(null);
              if (option !== category) onPick(option);
            }}
          >
            {option}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
