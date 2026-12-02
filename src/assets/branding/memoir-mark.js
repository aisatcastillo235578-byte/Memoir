// Open-book M monogram, shared by the DOM and the monitor's canvas fallback.
export const memoirMarkPaths=[
  'M3 13C22 11 39 23 47 34V69C33 59 18 58 3 61C8 58 9 55 9 49V23C9 18 7 15 3 13ZM17 24V49C28 51 38 56 44 63V36C36 30 27 26 17 24Z',
  'M93 13C74 11 57 23 49 34V69C63 59 78 58 93 61C88 58 87 55 87 49V23C87 18 89 15 93 13ZM79 24V49C68 51 58 56 52 63V36C60 30 69 26 79 24Z',
  'M14 3C29 4 41 15 46 28C36 18 25 11 14 9ZM82 3C67 4 55 15 50 28C60 18 71 11 82 9ZM46 34Q48 31 50 34V66Q48 72 46 66Z',
];

export function drawMemoirMark(context,x,y,width){
  context.save();context.translate(x,y);context.scale(width/96,width/96);
  memoirMarkPaths.forEach(path=>context.fill(new Path2D(path),'evenodd'));
  context.restore();
}
