from extensions import db
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash

# ========================================
# BaseModel - מחלקת בסיס לכל המודלים
# ========================================
class BaseModel(db.Model):
    """
    מחלקת בסיס שכל המודלים יורשים ממנה.
    מכילה: id ומתודת save()
    """
    __abstract__ = True  # לא ליצור טבלה עבור מחלקה זו
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    
    def save(self):
        """שמירת המופע ב-DB"""
        db.session.add(self)
        db.session.commit()
    
    def delete(self):
        """מחיקת המופע מ-DB"""
        db.session.delete(self)
        db.session.commit()


# ========================================
# User - נתוני משתמש
# ========================================
class User(BaseModel):
    """
    מודל משתמש
    role: 'Admin' / 'Uploader' / 'Reader'
    is_approved_uploader: האם המנהל אישר את המשתמש להעלות מתכונים
    """
    __tablename__ = 'users'
    
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=True)
    phone = db.Column(db.String(20), nullable=True)
    address = db.Column(db.String(255), nullable=True)
    
    # הרשאות
    role = db.Column(db.String(20), default='Reader')  # Admin, Uploader, Reader
    is_approved_uploader = db.Column(db.Boolean, default=False)
    is_blocked = db.Column(db.Boolean, default=False)
    approval_request_pending = db.Column(db.Boolean, default=False)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # קשרים
    recipes = db.relationship('Recipe', backref='uploader', lazy=True, cascade='all, delete-orphan')
    favorites = db.relationship('Favorite', backref='user', lazy=True, cascade='all, delete-orphan')
    ratings = db.relationship('Rating', backref='user', lazy=True, cascade='all, delete-orphan')
    sent_messages = db.relationship('Message', foreign_keys='Message.sender_id', backref='sender', lazy=True)
    received_messages = db.relationship('Message', foreign_keys='Message.receiver_id', backref='receiver', lazy=True)
    reminders = db.relationship('Reminder', backref='user', lazy=True, cascade='all, delete-orphan')
    
    def set_password(self, password):
        """הגבבת סיסמה - ✅ כפי שהמורה המליצה מאוד!"""
        self.password_hash = generate_password_hash(password)
    
    def check_password(self, password):
        """בדיקת סיסמה"""
        return check_password_hash(self.password_hash, password)
    
    def __repr__(self):
        return f'<User {self.username}>'


# ========================================
# Recipe - נתוני מתכון
# ========================================
class Recipe(BaseModel):
    """
    מודל מתכון
    variation_paths: JSON של 3 תמונות ווריאציה (שחור-לבן, blur, emboss)
    type: 'Dairy' / 'Meat' / 'Parve' (כשרות)
    """
    __tablename__ = 'recipes'
    
    # מידע בסיסי
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    instructions = db.Column(db.Text, nullable=True)
    tips = db.Column(db.Text, nullable=True)
    
    # תמונות
    image_path = db.Column(db.String(300), nullable=True)
    variation_paths = db.Column(db.Text, nullable=True)  # JSON של 3 ווריאציות
    
    # סיווג בסיסי
    type = db.Column(db.String(50), nullable=False)  # פרווה, חלבי, בשרי / Dairy, Meat, Parve
    category = db.Column(db.String(100), nullable=True)  # main_dishes, salads, etc.
    subcategory = db.Column(db.String(100), nullable=True)  # meat, chicken, etc.
    difficulty = db.Column(db.String(20), default='medium')  # easy, medium, hard
    
    # פרטים טכניים
    prep_time = db.Column(db.Integer, default=30)  # זמן הכנה בדקות
    servings = db.Column(db.Integer, default=4)  # מספר מנות
    
    # שדות נוספים מהמסמך הראשון
    flavor_profile = db.Column(db.String(100), nullable=True)  # מתוק, מלוח, חריף
    meal_time = db.Column(db.String(50), nullable=True)  # ארוחת בוקר, צהריים, ערב
    cooking_method = db.Column(db.String(100), nullable=True)  # אפייה, טיגון, בישול
    season = db.Column(db.String(50), nullable=True)  # קיץ, חורף, כל השנה
    
    # הרשאות וסטטוס
    uploader_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    is_public = db.Column(db.Boolean, default=False)
    is_approved = db.Column(db.Boolean, default=False)
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # קשרים
    ingredients = db.relationship('IngredientEntry', backref='recipe', lazy=True, cascade='all, delete-orphan')
    favorites = db.relationship('Favorite', backref='recipe', lazy=True, cascade='all, delete-orphan')
    ratings = db.relationship('Rating', backref='recipe', lazy=True, cascade='all, delete-orphan')
    
    def __repr__(self):
        return f'<Recipe {self.title}>'


# ========================================
# IngredientEntry - רכיב במתכון
# ========================================
class IngredientEntry(BaseModel):
    """
    מודל רכיב
    קשר One-to-Many עם Recipe
    """
    __tablename__ = 'ingredient_entries'
    
    recipe_id = db.Column(db.Integer, db.ForeignKey('recipes.id'), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    amount = db.Column(db.String(50), nullable=True)  # תומך גם בטקסט כמו "כוס אחת"
    unit = db.Column(db.String(50), nullable=True)
    
    def __repr__(self):
        return f'<Ingredient {self.name}>'


# ========================================
# ApprovalRequest - בקשה להיות Uploader
# ========================================
class ApprovalRequest(BaseModel):
    """
    מודל בקשת אישור להעלות מתכונים
    """
    __tablename__ = 'approval_requests'
    
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    status = db.Column(db.String(20), default='pending')  # pending, approved, rejected
    admin_response = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    processed_at = db.Column(db.DateTime, nullable=True)
    processed_by = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    
    def __repr__(self):
        return f'<ApprovalRequest User:{self.user_id} Status:{self.status}>'


# ========================================
# Favorite - מועדפים
# ========================================
class Favorite(BaseModel):
    """
    מודל מועדפים - קשר Many-to-Many בין User ל-Recipe
    """
    __tablename__ = 'favorites'
    
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    recipe_id = db.Column(db.Integer, db.ForeignKey('recipes.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    __table_args__ = (
        db.UniqueConstraint('user_id', 'recipe_id', name='unique_favorite'),
    )
    
    def __repr__(self):
        return f'<Favorite User:{self.user_id} Recipe:{self.recipe_id}>'


# ========================================
# Rating - דירוג מתכונים
# ========================================
class Rating(BaseModel):
    """
    מודל דירוג - כל משתמש יכול לדרג מתכון פעם אחת
    """
    __tablename__ = 'ratings'
    
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    recipe_id = db.Column(db.Integer, db.ForeignKey('recipes.id'), nullable=False)
    stars = db.Column(db.Integer, nullable=False)  # 1-5 כוכבים
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    __table_args__ = (
        db.UniqueConstraint('user_id', 'recipe_id', name='unique_rating'),
    )
    
    def __repr__(self):
        return f'<Rating User:{self.user_id} Recipe:{self.recipe_id} Stars:{self.stars}>'


# ========================================
# Message - הודעות בין משתמשים
# ========================================
class Message(BaseModel):
    """
    מודל הודעות - למשל, הודעה ממנהל למשתמש
    """
    __tablename__ = 'messages'
    
    sender_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    receiver_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    subject = db.Column(db.String(200), nullable=False)
    content = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def __repr__(self):
        return f'<Message From:{self.sender_id} To:{self.receiver_id}>'


# ========================================
# Reminder - תזכורות
# ========================================
class Reminder(BaseModel):
    """
    מודל תזכורות - למשל, תזכורת להכין מתכון
    """
    __tablename__ = 'reminders'
    
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    recipe_id = db.Column(db.Integer, db.ForeignKey('recipes.id'), nullable=True)
    reminder_date = db.Column(db.DateTime, nullable=False)
    is_completed = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def __repr__(self):
        return f'<Reminder {self.title}>'


# ========================================
# NewsletterSubscriber - מנויי ניוזלטר
# ========================================
class NewsletterSubscriber(BaseModel):
    """
    מודל מנויי ניוזלטר
    """
    __tablename__ = 'newsletter_subscribers'
    
    email = db.Column(db.String(120), unique=True, nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def __repr__(self):
        return f'<NewsletterSubscriber {self.email}>'


# ========================================
# PasswordResetCode - קוד איפוס סיסמה
# ========================================
class PasswordResetCode(BaseModel):
    """
    מודל קוד איפוס סיסמה
    """
    __tablename__ = 'password_reset_codes'
    
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    code = db.Column(db.String(10), nullable=False)
    phone = db.Column(db.String(20), nullable=False)
    is_used = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    expires_at = db.Column(db.DateTime, nullable=False)
    
    def __repr__(self):
        return f'<PasswordResetCode User:{self.user_id}>'