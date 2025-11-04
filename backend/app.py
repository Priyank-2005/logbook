# backend/app.py
from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_jwt_extended import create_access_token, jwt_required, JWTManager
from werkzeug.security import generate_password_hash, check_password_hash
import os

# --- 1. APP & DATABASE CONFIGURATION ---
app = Flask(__name__)
CORS(app) 

basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + os.path.join(basedir, 'app.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config["JWT_SECRET_KEY"] = "your-super-secret-key-change-it" 
jwt = JWTManager(app)
db = SQLAlchemy(app)

# --- 2. DATABASE MODELS (THE 3 TABLES) ---

# User model (for login)
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)
    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

# Table 1: Arrival Log
class Arrival(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    arrival_date = db.Column(db.String(20), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    item = db.Column(db.String(100), nullable=False)
    lot_no = db.Column(db.String(50))
    godown_no = db.Column(db.String(50)) # Changed from gate_no

# Table 2: Delivery Log
class Delivery(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    delivery_no = db.Column(db.String(50))
    item = db.Column(db.String(100), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    delivery_date = db.Column(db.String(20))
    delivery_time = db.Column(db.String(20))
    vehicle_no = db.Column(db.String(50))

# Table 3: The live balance/stock
class Balance(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    item_name = db.Column(db.String(100), unique=True, nullable=False)
    current_quantity = db.Column(db.Integer, nullable=False, default=0)

# --- 3. AUTHENTICATION ROUTES (No change) ---
@app.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    if User.query.filter_by(username=data.get('username')).first():
        return jsonify({"msg": "Username already exists"}), 409
    new_user = User(username=data.get('username'))
    new_user.set_password(data.get('password'))
    db.session.add(new_user)
    db.session.commit()
    return jsonify({"msg": "User created successfully"}), 201

@app.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    user = User.query.filter_by(username=data.get('username')).first()
    if user and user.check_password(data.get('password')):
        access_token = create_access_token(identity=user.username)
        return jsonify(access_token=access_token)
    return jsonify({"msg": "Bad username or password"}), 401

# --- 4. NEW API ENDPOINTS ---

# POST an Arrival (and update balance)
@app.route('/arrivals', methods=['POST'])
@jwt_required()
def add_arrival():
    data = request.get_json()
    try:
        # 1. Add to Arrival log
        new_arrival = Arrival(
            arrival_date=data['arrival_date'],
            quantity=int(data['quantity']),
            item=data['item'],
            lot_no=data.get('lot_no'),
            godown_no=data.get('godown_no')
        )
        db.session.add(new_arrival)
        
        # 2. Update Balance table
        balance_item = Balance.query.filter_by(item_name=data['item']).first()
        if balance_item:
            balance_item.current_quantity += int(data['quantity'])
        else:
            # First time for this item, create it
            balance_item = Balance(item_name=data['item'], current_quantity=int(data['quantity']))
            db.session.add(balance_item)
            
        db.session.commit()
        return jsonify({"msg": "Arrival added and balance updated"}), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"msg": "Error processing arrival", "error": str(e)}), 400

# POST a Delivery (and update balance)
@app.route('/deliveries', methods=['POST'])
@jwt_required()
def add_delivery():
    data = request.get_json()
    try:
        item_name = data['item']
        quantity_to_deliver = int(data['quantity'])

        # 1. Check if item exists and has enough stock
        balance_item = Balance.query.filter_by(item_name=item_name).first()
        
        if not balance_item:
            return jsonify({"msg": f"Item '{item_name}' not found in balance."}), 404
            
        if balance_item.current_quantity < quantity_to_deliver:
            return jsonify({"msg": f"Not enough stock for '{item_name}'. Available: {balance_item.current_quantity}"}), 400

        # 2. Add to Delivery log
        new_delivery = Delivery(
            delivery_no=data.get('delivery_no'),
            item=item_name,
            quantity=quantity_to_deliver,
            delivery_date=data.get('delivery_date'),
            delivery_time=data.get('delivery_time'),
            vehicle_no=data.get('vehicle_no')
        )
        db.session.add(new_delivery)
        
        # 3. Update Balance (subtract)
        balance_item.current_quantity -= quantity_to_deliver
        
        db.session.commit()
        return jsonify({"msg": "Delivery added and balance updated"}), 201

    except Exception as e:
        db.session.rollback()
        return jsonify({"msg": "Error processing delivery", "error": str(e)}), 400

# GET endpoints for the 3 pages
@app.route('/arrivals', methods=['GET'])
@jwt_required()
def get_arrivals():
    arrivals = Arrival.query.all()
    return jsonify([{
        "id": a.id, "arrival_date": a.arrival_date, "quantity": a.quantity,
        "item": a.item, "lot_no": a.lot_no, "godown_no": a.godown_no
    } for a in arrivals])

@app.route('/deliveries', methods=['GET'])
@jwt_required()
def get_deliveries():
    deliveries = Delivery.query.all()
    return jsonify([{
        "id": d.id, "delivery_no": d.delivery_no, "item": d.item, "quantity": d.quantity,
        "delivery_date": d.delivery_date, "delivery_time": d.delivery_time, "vehicle_no": d.vehicle_no
    } for d in deliveries])

@app.route('/balance', methods=['GET'])
@jwt_required()
def get_balance():
    balance = Balance.query.all()
    return jsonify([{
        "id": b.id, "item_name": b.item_name, "current_quantity": b.current_quantity
    } for b in balance])

# Run the app
if __name__ == '__main__':
    with app.app_context():
        db.create_all() # This creates all 3 tables
    app.run(debug=True)