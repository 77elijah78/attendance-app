export type MatrixGrid={
 nameWidth:number;
 cellWidth:number;
 rowHeight:number;
 headerHeight:number;
 width:number;
 viewport:number;
};

/** Pure dimensions keep portrait behavior stable and give landscape cells a bounded, touchable size. */
export function getMatrixGrid(viewport:number,fontScale:number,landscape:boolean):MatrixGrid {
 const safeViewport=Math.max(1,viewport);
 const nameWidth=landscape
  ? Math.max(112,Math.min(140,safeViewport*.24))
  : Math.max(142,Math.min(190,safeViewport*.35));
 const cellWidth=Math.max(landscape?56:96,(safeViewport-nameWidth)/7);
 const rowHeight=landscape?Math.max(64,Math.ceil(64*fontScale)):Math.max(96,Math.ceil(84*fontScale));
 const headerHeight=landscape?Math.max(44,Math.ceil(40*fontScale)):Math.max(52,Math.ceil(48*fontScale));
 return {nameWidth,cellWidth,rowHeight,headerHeight,width:nameWidth+7*cellWidth,viewport:safeViewport};
}
