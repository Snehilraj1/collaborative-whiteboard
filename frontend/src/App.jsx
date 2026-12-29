import { useState, useRef, useEffect, useInsertionEffect } from 'react'
import './App.css'

function App() {
  const canvasRef = useRef(null); 
  const shapesRef = useRef([]);
  const activestrokesRef = useRef(null); 
  const isDrawing = useRef(false);
  const wsRef = useRef(null); 
  const [activeTool, setActiveTool] = useState("pen");
  const [color, setColor] = useState("black");
  const [width, setWidth] = useState(5); 
  const [roomid, setRoomid] = useState(null);
  const [userid, setUserid] = useState('');
  const [inputid, setInputid] = useState('');
  const pointsBufferRef = useRef([]); 
  const lastSendRef = useRef(0); 

  function send(payload){
    if (wsRef.current?.readyState === WebSocket.OPEN){
      wsRef.current.send(JSON.stringify(payload)); 
    }
  }

  useEffect(
    () => {
      if (!roomid) return; 
      const ws = wsRef.current = new WebSocket(`ws://localhost:8000/ws/${roomid}`);
      
      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data); 
        if (msg.type === "init"){
          shapesRef.current = msg.shapes;
        }
        else if (msg.type === "stroke_start" || msg.type === "add_shape"){
        shapesRef.current.push(msg.shape)}
        else if (msg.type === "stroke_points"){
          for(const shape of shapesRef.current.toReversed()){
            if (shape.id === msg.id){
              shape.points.push(...msg.points);
              break;
            }
          }

        }
        else if (msg.type === "clear"){
          shapesRef.current = []; 
        }
        else if (msg.type === "undo"){
            for(let i = shapesRef.current.length-1; i>=0; i--){
              if (shapesRef.current[i].id === msg.removed_id){
                shapesRef.current.splice(i, 1); 
                break;
            }
            }
        }
        render();
      }
      return () => {ws.close();}
    }
  , [roomid])



  function handleUndo(){
    for(let i = shapesRef.current.length-1; i>=0; i--){
      if (shapesRef.current[i].userid === userid){
        send({type: "undo", removed_id: shapesRef.current[i].id})
        shapesRef.current.splice(i, 1); 
        render();
        break;
      }
    }
  }
  function getPos(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function handlePointerDown(e){
    isDrawing.current = true; 
    const stroke = { id: crypto.randomUUID(), color: color, width: width, points: [getPos(e)], tool: activeTool, userid: userid};
    shapesRef.current.push(stroke);
    activestrokesRef.current = stroke;
    lastSendRef.current = Date.now();

    if (activeTool === "pen" || activeTool ==="eraser"){
      send({type: "stroke_start", shape: stroke})
    }
  }

  function handlePointerMove(e){
    if (!isDrawing.current || !activestrokesRef.current) return; 
    const tool = activestrokesRef.current.tool

    if ( tool === "pen" || tool === "eraser"){
      const pos = getPos(e);
      activestrokesRef.current.points.push(pos)
      pointsBufferRef.current.push(pos)

      if (Date.now() - lastSendRef.current >= 30){
        send({ type: "stroke_points", id: activestrokesRef.current.id, points: pointsBufferRef.current, userid: userid});
        pointsBufferRef.current = []; 
        lastSendRef.current = Date.now();
      }
      
    }
    else if (tool === "line"){
      if (activestrokesRef.current.points.length !== 1) activestrokesRef.current.points.pop(); 
      activestrokesRef.current.points.push(getPos(e))
    }
    render();
  }

  function handlePointerUp(e){
    if (activestrokesRef.current?.tool === "line"){
      send({ type: "add_shape", shape: activestrokesRef.current, userid: userid });
    }

    if ((activestrokesRef.current?.tool === "pen" || activestrokesRef.current?.tool === "eraser") && pointsBufferRef.current.length > 0) send({ type: "stroke_points", id: activestrokesRef.current.id, points: pointsBufferRef.current, userid: userid });
    pointsBufferRef.current = []; 
    isDrawing.current = false; 
    activestrokesRef.current = null; 
  }


  function render(){
    const canvas = canvasRef.current; 
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const stroke of shapesRef.current){
      if (stroke.points.length < 2) continue;

      ctx.globalCompositeOperation = stroke.tool === "eraser" ? "destination-out" : "source-over";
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
     onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} ></canvas>
    <button onClick={() => { shapesRef.current = [];render(); send({type: "clear", userid: userid}) }}>Clear</button>
    <button onClick={() => setActiveTool("pen")}>Pen</button>
    <button onClick={() => setActiveTool("line")}>Straight Line</button>
    <button onClick={() => setActiveTool("eraser")}>Eraser</button>
    <input type="color" onChange={(e) => setColor(e.target.value)}/>
    <input type="range" onChange={(e) => {
      setWidth(e.target.value); 
    }}
     min={1} max={20} step={0.5}/>

    {!roomid ? (
    <>
    <input type="text" value={inputid} onChange={(e) => setInputid(e.target.value)}/>
    <button onClick={
      () => {setRoomid(inputid); setUserid(crypto.randomUUID())}
    }>Join/Host</button>
    </>
    ): (
      <>
      <p>
        RoomId: {roomid}
      </p>
      <button onClick={
      () => {
        setRoomid(null);
        setInputid("");
        shapesRef.current = []; 
        render();
      }
    }>Leave</button>
    </>
    )}
    <button onClick={handleUndo}>Undo</button>
    </>
  )
}

export default App
