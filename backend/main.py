from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
# variables 
active_connections: list[WebSocket] = []
board_shapes: list[dict] = []

async def broadcast(message: dict, sender: WebSocket):
    disconnected = []
    for conn in active_connections:
        if conn is sender:
            continue
        try:
            await conn.send_json(message)
        except Exception:
            disconnected.append(conn)

    for conn in disconnected:
        if conn in active_connections:
            active_connections.remove(conn)


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    active_connections.append(websocket)
    await websocket.send_json({"type": "init", "shapes": board_shapes})
    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            if msg_type == "stroke_start":
                board_shapes.append(data["shape"])
            elif msg_type == "stroke_points":
                stroke_id = data["id"]
                points = data["points"]
                for shape in reversed(board_shapes):
                    if shape["id"] == stroke_id:
                        shape["points"].extend(points)
                        break

            elif msg_type == "add_shape":
                board_shapes.append(data["shape"])
            elif msg_type == "clear":
                board_shapes.clear()

            else:
                continue

            await broadcast(data, websocket)
    except WebSocketDisconnect:
        if websocket in active_connections:
            active_connections.remove(websocket)