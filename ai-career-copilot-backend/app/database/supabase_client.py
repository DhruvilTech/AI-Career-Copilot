import os
import json
import uuid
from datetime import datetime

# ========================================================
# TRAIN / MOCK DATABASE (Bypass Real Supabase completely)
# ========================================================

DB_FILE = os.path.join(os.path.dirname(__file__), "train_data.json")
UPLOADS_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "uploads")
os.makedirs(UPLOADS_DIR, exist_ok=True)
os.makedirs(os.path.join(UPLOADS_DIR, "resumes"), exist_ok=True)

def load_db():
    if not os.path.exists(DB_FILE):
        with open(DB_FILE, "w") as f:
            json.dump({"users": [], "sessions": {}, "profiles": [], "resumes": [], "interviews": [], "chats": []}, f)
    try:
        with open(DB_FILE, "r") as f:
            return json.load(f)
    except:
        return {"users": [], "sessions": {}, "profiles": [], "resumes": [], "interviews": [], "chats": []}

def save_db(data):
    with open(DB_FILE, "w") as f:
        json.dump(data, f, indent=4)

class MockAuth:
    def sign_up(self, credentials):
        db = load_db()
        email = credentials.get("email")
        password = credentials.get("password")
        
        for user in db["users"]:
            if user["email"] == email:
                class AuthError(Exception): pass
                raise AuthError("User already exists")
                
        user_id = str(uuid.uuid4())
        db["users"].append({
            "id": user_id,
            "email": email,
            "password": password
        })
        save_db(db)
        
        class MockUser:
            id = user_id
            email = email
            
        class MockResponse:
            user = MockUser()
            
        return MockResponse()

    def sign_in_with_password(self, credentials):
        db = load_db()
        email = credentials.get("email")
        password = credentials.get("password")
        
        for user in db["users"]:
            if user["email"] == email and user["password"] == password:
                token = str(uuid.uuid4())
                if "sessions" not in db:
                    db["sessions"] = {}
                db["sessions"][token] = user["id"]
                save_db(db)
                
                class MockUser:
                    id = user["id"]
                    email = user["email"]
                class MockSession:
                    access_token = token
                class MockResponse:
                    user = MockUser()
                    session = MockSession()
                return MockResponse()
                
        class AuthError(Exception): pass
        raise AuthError("Invalid login credentials")

    def get_user(self, token):
        db = load_db()
        sessions = db.get("sessions", {})
        if token in sessions:
            user_id = sessions[token]
            class MockUser:
                id = user_id
            class MockResponse:
                user = MockUser()
            return MockResponse()
        return None

class MockQuery:
    def __init__(self, table, op, record=None):
        self.table = table
        self.op = op
        self.record = record
        self.filters = []
        self.order_col = None
        self.desc = False

    def eq(self, col, val):
        self.filters.append((col, val))
        return self

    def order(self, col, desc=False):
        self.order_col = col
        self.desc = desc
        return self

    def execute(self):
        db_data = load_db()
        if self.table not in db_data:
            db_data[self.table] = []
        table_data = db_data[self.table]
        
        if self.op == "select":
            res = table_data
            for col, val in self.filters:
                res = [r for r in res if r.get(col) == val]
            if self.order_col:
                res.sort(key=lambda x: x.get(self.order_col, ""), reverse=self.desc)
            class MockResult:
                data = res
            return MockResult()
            
        elif self.op == "insert":
            if "id" not in self.record:
                self.record["id"] = str(uuid.uuid4())
            if "created_at" not in self.record and "uploaded_at" not in self.record and self.table != "resumes":
                self.record["created_at"] = datetime.utcnow().isoformat()
            if self.table == "resumes" and "uploaded_at" not in self.record:
                self.record["uploaded_at"] = datetime.utcnow().isoformat()
                
            table_data.insert(0, self.record)
            db_data[self.table] = table_data
            save_db(db_data)
            
            class MockResult:
                data = [self.record]
            return MockResult()

class MockTableProxy:
    def __init__(self, table_name):
        self.table_name = table_name

    def select(self, columns):
        return MockQuery(self.table_name, "select")

    def insert(self, record):
        return MockQuery(self.table_name, "insert", record)

class MockBucketProxy:
    def __init__(self, bucket_name):
        self.bucket_name = bucket_name
        self.bucket_dir = os.path.join(UPLOADS_DIR, bucket_name)
        os.makedirs(self.bucket_dir, exist_ok=True)
        
    def upload(self, path, file, file_options=None):
        out_path = os.path.join(self.bucket_dir, os.path.basename(path))
        with open(out_path, "wb") as f:
            f.write(file)
        return {"status": "ok"}
        
    def get_public_url(self, path):
        # We serve from python at /uploads/...
        return f"http://localhost:8000/uploads/{self.bucket_name}/{os.path.basename(path)}"

class MockStorageFacade:
    def from_(self, bucket_name):
        return MockBucketProxy(bucket_name)

class LocalMockSupabase:
    def __init__(self):
        self.auth = MockAuth()
        self.storage = MockStorageFacade()
    
    def table(self, name):
        return MockTableProxy(name)

supabase = LocalMockSupabase()
