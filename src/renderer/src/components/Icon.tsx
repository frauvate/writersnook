const paths = {
  back: 'M10 3 5 8l5 5',
  up: 'M3 10l5-5 5 5',
  down: 'M3 6l5 5 5-5',
  right: 'M6 3l5 5-5 5',
  add: 'M8 3v10M3 8h10',
  remove: 'M3 8h10',
  close: 'M4 4l8 8M12 4l-8 8',
  search: 'M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM10.5 10.5 14 14',
  projects: 'M1.5 2.5h13v11h-13zM6 2.5v11',
  contents: 'M1.5 2.5h13v11h-13zM6 2.5v11M8.5 5.5h3.5M8.5 8h3.5M8.5 10.5h3.5',
  side: 'M1.5 2.5h13v11h-13zM9.5 2.5v11',
  focus: 'M2 5.5V2h3.5M10.5 2H14v3.5M14 10.5V14h-3.5M5.5 14H2v-3.5'
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}
