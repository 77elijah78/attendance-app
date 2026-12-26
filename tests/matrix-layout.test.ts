import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {getMatrixGrid} from '../src/features/attendance/matrix/layout';

test('portrait grid keeps the existing touchable dimensions',()=>{
 const grid=getMatrixGrid(390,1,false);
 assert.equal(grid.nameWidth,142);
 assert.equal(grid.cellWidth,96);
 assert.equal(grid.rowHeight,96);
 assert.equal(grid.headerHeight,52);
 assert.equal(grid.width,grid.nameWidth+7*grid.cellWidth);
});

test('landscape grid uses compact rows and fits a typical grid viewport',()=>{
 const grid=getMatrixGrid(520,1,true);
 assert.ok(grid.rowHeight>=64);
 assert.ok(grid.headerHeight>=44);
 assert.ok(grid.cellWidth>=56);
 assert.ok(grid.width<=grid.viewport+1);
});

test('narrow landscape grids retain touch targets and remain horizontally scrollable',()=>{
 const grid=getMatrixGrid(360,1,true);
 assert.ok(grid.cellWidth>=56);
 assert.ok(grid.rowHeight>=64);
 assert.ok(grid.width>grid.viewport);
});

test('font scaling increases row and header heights without changing the grid width contract',()=>{
 const grid=getMatrixGrid(520,1.5,true);
 assert.ok(grid.rowHeight>=96);
 assert.ok(grid.headerHeight>=60);
 assert.equal(grid.width,grid.nameWidth+7*grid.cellWidth);
});
