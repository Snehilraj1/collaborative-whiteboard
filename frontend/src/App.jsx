import { useState, useRef } from 'react'
import './App.css'

function App() {
  const canvasRef = useRef(null); 
  const shapesRef = useRef([]);
  const activestrokesRef = useRef(null); 
  const isDrawing = useRef(false);
  const [activeTool, setActiveTool] = useState("pen");

  function getPos(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function handlePointerDown(e){
    isDrawing.current = true; 
    const stroke = { id: crypto.randomUUID(), color: 'red', width: 5, points: [getPos(e)], tool: activeTool};
    shapesRef.current.push(stroke);
    activestrokesRef.current = stroke;
  }

  function handlePointerMove(e){
    if (!isDrawing.current || !activestrokesRef.current) return; 
    const tool = activestrokesRef.current.tool

    if ( tool === "pen"){
      activestrokesRef.current.points.push(getPos(e))
    }
    else if (tool === "line"){
      if (activestrokesRef.current.points.length !== 1) activestrokesRef.current.points.pop(); 
      activestrokesRef.current.points.push(getPos(e))
    }
    render();
  }

  function handlePointerUp(e){
    isDrawing.current = false; 
    activestrokesRef.current = null; 
  }

  function render(){
    const canvas = canvasRef.current; 
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const stroke of shapesRef.current){
      if (stroke.points.length < 2) continue; 
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width; 
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);

      for (let i = 1; i < stroke.points.length; i++){
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y); 
      }
      ctx.stroke();

    }

    }

  return (
    <>
    <canvas ref={canvasRef} width={500} height={500} className='canvas' onPointerDown={handlePointerDown}
     onPointerMove={handlePointerMove} onPointerUp={handlePointerUp}></canvas>
    <button onClick={() => { shapesRef.current = []; render() }}>Clear</button>
    <button onClick={() => setActiveTool("pen")}>Pen</button>
    <button onClick={() => setActiveTool("line")}>Straight Line</button>
    </>
  )
}

export default App
