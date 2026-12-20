import type { ReactNode } from 'react'

// One-colour line icons, drawn on a 16px grid with a 1.5px stroke.
type P = { className?: string }

const Svg = ({ className, children }: P & { children: ReactNode }) => (
  <svg
    className={'icon' + (className ? ' ' + className : '')}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)

export const SearchIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="7" cy="7" r="4.25" />
    <path d="M10.25 10.25 13.5 13.5" />
  </Svg>
)

export const NoteIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 2.75h5.25L12 5.5v7.75H4z" />
    <path d="M9 2.75V5.75h3M6 8.5h4M6 10.75h2.5" />
  </Svg>
)

export const NewNoteIcon = (p: P) => (
  <Svg {...p}>
    <path d="M8.5 2.75H4v10.5h8V6.5" />
    <path d="M11.75 1.75v4M9.75 3.75h4" />
  </Svg>
)

export const NewFolderIcon = (p: P) => (
  <Svg {...p}>
    <path d="M2.25 4.25v8.5h11.5v-7H8L6.5 4.25z" />
    <path d="M8 7.5v3.5M6.25 9.25h3.5" />
  </Svg>
)

export const FolderIcon = (p: P) => (
  <Svg {...p}>
    <path d="M2.25 4.25v8.5h11.5v-7H8L6.5 4.25z" />
  </Svg>
)

export const GraphIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="4" cy="11.5" r="1.75" />
    <circle cx="12" cy="11" r="1.75" />
    <circle cx="8" cy="4" r="1.75" />
    <path d="M7.1 5.5 4.9 10M8.9 5.5l2.2 4M5.75 11.4h4.5" />
  </Svg>
)

export const DayIcon = (p: P) => (
  <Svg {...p}>
    <rect x="2.75" y="3.5" width="10.5" height="9.75" rx="1.5" />
    <path d="M2.75 6.5h10.5M5.5 2v2.5M10.5 2v2.5" />
  </Svg>
)

export const CreateIcon = (p: P) => (
  <Svg {...p}>
    <path d="M8 3.5v9M3.5 8h9" />
  </Svg>
)
