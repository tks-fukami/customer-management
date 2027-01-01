const PATHS = {
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-7 8c0-3.500 3-6 7-6s7 2.500 7 6M16 4.500a3.500 3.500 0 0 1 0 6.200M18 13.500c2.500.800 4 2.900 4 5.500",
  personAdd: "M10 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7Zm-7 8c0-3.500 3-6 7-6 1.500 0 2.800.300 4 .900M18 14v6M15 17h6",
  upload: "M12 15V4M8 8l4-4 4 4M4 14v6h16v-6",
  document: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  search: "M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM15.500 15.500 21 21",
  close: "M5 5l14 14M19 5 5 19",
  birthday: "M4 20h16M5 20v-6h14v6M5 16.500c2.300 1.500 4.700-1.500 7 0s4.700-1.500 7 0M12 14V9M12 6V4",
  mobile: "M7 3h10v18H7zM11 18h2",
  phone: "M6 3h3l1.500 5-2 1.500a12 12 0 0 0 6 6l1.500-2 5 1.500v3c0 1.500-1 2.500-2.500 2.500C10.500 20.500 3.500 13.500 3.500 5.500 3.500 4 4.500 3 6 3Z",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  edit: "M4 20l1-4L16 5l3 3L8 19l-4 1ZM14 7l3 3",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  prev: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
