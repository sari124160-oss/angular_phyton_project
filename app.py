import os
import json
import uuid
import random
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.utils import secure_filename
from PIL import Image, ImageFilter
from datetime import datetime, timedelta

from extensions import db
from models import User, Recipe, IngredientEntry, Favorite, Rating, NewsletterSubscriber, Message, Reminder, PasswordResetCode
from decorators import require_auth, require_admin, require_uploader

UPLOAD_FOLDER = 'uploads'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def process_image_variations(original_path):
    variations = []
    base_dir = os.path.dirname(original_path)
    filename = os.path.basename(original_path)
    name, ext = os.path.splitext(filename)
    
    try:
        with Image.open(original_path) as img:
            bw_name = f"{name}_bw{ext}"
            img.convert('L').save(os.path.join(base_dir, bw_name))
            variations.append(bw_name)
            
            blur_name = f"{name}_blur{ext}"
            img.filter(ImageFilter.GaussianBlur(radius=5)).save(os.path.join(base_dir, blur_name))
            variations.append(blur_name)
            
            emb_name = f"{name}_emboss{ext}"
            img.filter(ImageFilter.EMBOSS).save(os.path.join(base_dir, emb_name))
            variations.append(emb_name)
            
        print(f"✅ Created {len(variations)} image variations")
    except Exception as e:
        print(f"❌ Image processing error: {e}")
    
    return variations

def create_app():
    app = Flask(__name__)
    app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///project_db.sqlite'
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
    app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024

    if not os.path.exists(UPLOAD_FOLDER):
        os.makedirs(UPLOAD_FOLDER)

    CORS(app, 
         origins=["http://localhost:*", "http://127.0.0.1:*"],
         methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
         allow_headers=["Content-Type", "Authorization"],
         supports_credentials=True)
    
    @app.after_request
    def after_request(response):
        response.headers.add('Access-Control-Allow-Origin', '*')
        response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
        response.headers.add('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
        return response
    
    db.init_app(app)

    with app.app_context():
        db.create_all()
        print("✅ Database initialized")

    # ==================== AUTH ====================
    
    @app.route('/api/register', methods=['POST', 'OPTIONS'])
    def register():
        if request.method == 'OPTIONS':
            return '', 204
            
        try:
            data = request.get_json()
            username = data.get('username')
            password = data.get('password')
            email = data.get('email')
            phone = data.get('phone')
            address = data.get('address')
            
            if not username or not password:
                return jsonify({'message': 'שם משתמש וסיסמה חובה'}), 400
            
            if User.query.filter_by(username=username).first():
                return jsonify({'message': 'שם משתמש כבר קיים'}), 409
            
            if email and User.query.filter_by(email=email).first():
                return jsonify({'message': 'אימייל כבר רשום'}), 409
            
            role = 'Admin' if username.lower() == 'admin' else 'Reader'
            
            user = User(
                username=username,
                email=email,
                phone=phone,
                address=address,
                role=role,
                is_approved_uploader=(role == 'Admin')
            )
            
            user.set_password(password)
            user.save()
            
            print(f"✅ New user: {username} ({role})")
            
            return jsonify({
                'message': 'נרשמת בהצלחה!',
                'role': role,
                'user_id': user.id
            }), 201
            
        except Exception as e:
            print(f"❌ Registration error: {str(e)}")
            return jsonify({'message': f'שגיאה: {str(e)}'}), 500

    @app.route('/api/login', methods=['POST', 'OPTIONS'])
    def login():
        if request.method == 'OPTIONS':
            return '', 204
            
        try:
            data = request.get_json()
            username = data.get('username')
            password = data.get('password')
            
            if not username or not password:
                return jsonify({'message': 'שם משתמש וסיסמה חובה'}), 400
            
            user = User.query.filter_by(username=username).first()
            
            if not user or not user.check_password(password):
                return jsonify({'message': 'שם משתמש או סיסמה שגויים'}), 401
            
            can_upload = (user.role == 'Admin') or (user.role == 'Uploader' and user.is_approved_uploader)
            
            print(f"✅ Login: {username}")
            
            return jsonify({
                'user_id': user.id,
                'username': user.username,
                'email': user.email,
                'phone': user.phone,
                'address': user.address,
                'role': user.role,
                'is_approved': user.is_approved_uploader,
                'can_upload': can_upload
            }), 200
            
        except Exception as e:
            print(f"❌ Login error: {str(e)}")
            return jsonify({'message': f'שגיאה: {str(e)}'}), 500

    # ==================== RECIPES ====================
    
    @app.route('/api/add_recipe', methods=['POST'])
    @require_uploader
    def add_recipe(user):
        try:
            title = request.form.get('title')
            description = request.form.get('description')
            recipe_type = request.form.get('type')
            category = request.form.get('category', 'all')
            subcategory = request.form.get('subcategory', '')
            difficulty = request.form.get('difficulty')
            prep_time = int(request.form.get('prep_time', 0))
            servings = int(request.form.get('servings', 4))
            instructions = request.form.get('instructions', '')
            tips = request.form.get('tips', '')
            flavor_profile = request.form.get('flavor_profile', '')
            meal_time = request.form.get('meal_time', '')
            cooking_method = request.form.get('cooking_method', '')
            season = request.form.get('season', '')

            file = request.files.get('image')
            filename = ""
            variations = []
            
            if file and allowed_file(file.filename):
                filename = secure_filename(f"{uuid.uuid4()}_{file.filename}")
                filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
                file.save(filepath)
                variations = process_image_variations(filepath)

            auto_approve = (user.role == 'Admin' or user.role == 'Uploader')
            
            new_recipe = Recipe(
                title=title,
                description=description,
                type=recipe_type,
                category=category,
                subcategory=subcategory,
                difficulty=difficulty,
                prep_time=prep_time,
                servings=servings,
                instructions=instructions,
                tips=tips,
                flavor_profile=flavor_profile,
                meal_time=meal_time,
                cooking_method=cooking_method,
                season=season,
                image_path=filename,
                variation_paths=json.dumps(variations),
                uploader_id=user.id,
                is_public=True,
                is_approved=auto_approve
            )
            
            new_recipe.save()

            ingredients_data = json.loads(request.form.get('ingredients', '[]'))
            for ing in ingredients_data:
                ingredient = IngredientEntry(
                    name=ing['name'],
                    amount=ing['amount'],
                    unit=ing['unit'],
                    recipe_id=new_recipe.id
                )
                ingredient.save()

            message = 'המתכון נשמר ופורסם!' if auto_approve else 'המתכון נשלח לאישור'
            
            return jsonify({
                'message': message, 
                'recipe_id': new_recipe.id,
                'auto_approved': auto_approve
            }), 201
            
        except Exception as e:
            print(f"❌ Error: {str(e)}")
            return jsonify({'message': str(e)}), 500

    @app.route('/api/all_recipes', methods=['GET'])
    def all_recipes():
        show_all = request.args.get('show_all', 'false').lower() == 'true'
        
        if show_all:
            recipes = Recipe.query.all()
        else:
            recipes = Recipe.query.filter_by(is_approved=True).all()
        
        result = []
        for r in recipes:
            ratings = Rating.query.filter_by(recipe_id=r.id).all()
            avg_rating = sum(rating.stars for rating in ratings) / len(ratings) if ratings else 0
            
            result.append({
                'id': r.id,
                'title': r.title,
                'description': r.description,
                'type': r.type,
                'category': r.category,
                'subcategory': r.subcategory,
                'image_path': r.image_path,
                'prep_time': r.prep_time,
                'difficulty': r.difficulty,
                'servings': r.servings,
                'flavor_profile': r.flavor_profile,
                'meal_time': r.meal_time,
                'cooking_method': r.cooking_method,
                'season': r.season,
                'uploader_id': r.uploader_id,
                'is_public': r.is_public,
                'is_approved': r.is_approved,
                'created_at': r.created_at.isoformat() if r.created_at else None,
                'average_rating': round(avg_rating, 1),
                'rating_count': len(ratings),
                'ingredients': [
                    {'name': i.name, 'amount': i.amount, 'unit': i.unit}
                    for i in r.ingredients
                ]
            })
        
        return jsonify(result), 200

    @app.route('/api/my_recipes/<int:user_id>', methods=['GET'])
    def my_recipes(user_id):
        recipes = Recipe.query.filter_by(uploader_id=user_id).all()
        return jsonify([{
            'id': r.id,
            'title': r.title,
            'description': r.description,
            'type': r.type,
            'category': r.category,
            'image_path': r.image_path,
            'prep_time': r.prep_time,
            'difficulty': r.difficulty,
            'is_public': r.is_public,
            'is_approved': r.is_approved,
            'created_at': r.created_at.isoformat() if r.created_at else None
        } for r in recipes]), 200

    @app.route('/api/recipes/<int:recipe_id>', methods=['GET'])
    def get_recipe(recipe_id):
        r = Recipe.query.get_or_404(recipe_id)
        uploader = User.query.get(r.uploader_id)
        
        ratings = Rating.query.filter_by(recipe_id=r.id).all()
        avg_rating = sum(rating.stars for rating in ratings) / len(ratings) if ratings else 0
        
        return jsonify({
            'id': r.id,
            'title': r.title,
            'description': r.description,
            'instructions': r.instructions,
            'tips': r.tips,
            'image_path': r.image_path,
            'variation_paths': r.variation_paths,
            'type': r.type,
            'category': r.category,
            'subcategory': r.subcategory,
            'difficulty': r.difficulty,
            'prep_time': r.prep_time,
            'servings': r.servings,
            'uploader_name': uploader.username if uploader else "Unknown",
            'uploader_email': uploader.email if uploader else "",
            'average_rating': round(avg_rating, 1),
            'rating_count': len(ratings),
            'ingredients': [
                {'name': i.name, 'amount': i.amount, 'unit': i.unit}
                for i in r.ingredients
            ]
        })

    @app.route('/api/recipes/<int:recipe_id>/share', methods=['POST'])
    def share_recipe(recipe_id):
        recipe = Recipe.query.get_or_404(recipe_id)
        recipe.is_public = True
        db.session.commit()
        
        print(f"✅ Recipe shared: {recipe.title}")
        
        return jsonify({'message': 'המתכון נשלח לאישור המנהל'}), 200

    @app.route('/api/recipes/<int:recipe_id>', methods=['DELETE'])
    @require_auth
    def delete_recipe(user, recipe_id):
        recipe = Recipe.query.get_or_404(recipe_id)
        
        if recipe.uploader_id != user.id and user.role != 'Admin':
            return jsonify({'message': 'אין הרשאה'}), 403
        
        try:
            if recipe.image_path:
                img_path = os.path.join(app.config['UPLOAD_FOLDER'], recipe.image_path)
                if os.path.exists(img_path):
                    os.remove(img_path)
            
            variations = json.loads(recipe.variation_paths or '[]')
            for v in variations:
                v_path = os.path.join(app.config['UPLOAD_FOLDER'], v)
                if os.path.exists(v_path):
                    os.remove(v_path)
        except Exception as e:
            print(f"Error deleting files: {e}")

        recipe.delete()
        return jsonify({'message': 'המתכון נמחק'}), 200

    @app.route('/api/recipes/<int:recipe_id>', methods=['PUT'])
    @require_auth
    def update_recipe(user, recipe_id):
        recipe = Recipe.query.get_or_404(recipe_id)
        
        if recipe.uploader_id != user.id and user.role != 'Admin':
            return jsonify({'message': 'אין הרשאה'}), 403
        
        data = request.json
        recipe.title = data.get('title', recipe.title)
        recipe.description = data.get('description', recipe.description)
        recipe.instructions = data.get('instructions', recipe.instructions)
        recipe.prep_time = data.get('prep_time', recipe.prep_time)
        recipe.type = data.get('type', recipe.type)
        recipe.is_approved = False

        db.session.commit()
        return jsonify({"message": "המתכון עודכן"}), 200

    # ==================== FAVORITES ====================
    
    @app.route('/api/favorites/add', methods=['POST'])
    @require_auth
    def add_to_favorites(user):
        data = request.get_json()
        recipe_id = data.get('recipe_id')
        
        if not recipe_id:
            return jsonify({'message': 'חסר מזהה מתכון'}), 400
        
        existing = Favorite.query.filter_by(user_id=user.id, recipe_id=recipe_id).first()
        if existing:
            return jsonify({'message': 'כבר במועדפים', 'status': 'exists'}), 200
        
        new_fav = Favorite(user_id=user.id, recipe_id=recipe_id)
        new_fav.save()
        return jsonify({'message': 'נוסף למועדפים', 'status': 'added'}), 201

    @app.route('/api/favorites/<int:user_id>', methods=['GET'])
    def get_favorites(user_id):
        favorites = Favorite.query.filter_by(user_id=user_id).all()
        recipe_list = []
        
        for f in favorites:
            r = Recipe.query.get(f.recipe_id)
            if r:
                recipe_list.append({
                    'id': r.id,
                    'title': r.title,
                    'description': r.description,
                    'image_path': r.image_path,
                    'type': r.type,
                    'category': r.category,
                    'prep_time': r.prep_time
                })
        
        return jsonify(recipe_list), 200

    @app.route('/api/favorites/remove', methods=['POST'])
    @require_auth
    def remove_favorite(user):
        data = request.get_json()
        recipe_id = data.get('recipe_id')
        
        fav = Favorite.query.filter_by(user_id=user.id, recipe_id=recipe_id).first()
        if fav:
            fav.delete()
            return jsonify({'message': 'הוסר מהמועדפים'}), 200
        return jsonify({'message': 'לא נמצא'}), 404

    # ==================== RATING ====================
    
    @app.route('/api/recipes/rate', methods=['POST'])
    @require_auth
    def rate_recipe(user):
        data = request.get_json()
        recipe_id = data.get('recipe_id')
        stars = data.get('rating')

        if not recipe_id or not stars:
            return jsonify({'message': 'חסרים פרטים'}), 400

        rating = Rating.query.filter_by(user_id=user.id, recipe_id=recipe_id).first()
        if rating:
            rating.stars = stars
            message = 'הדירוג עודכן'
        else:
            rating = Rating(user_id=user.id, recipe_id=recipe_id, stars=stars)
            db.session.add(rating)
            message = 'דירוג נשמר'
        
        db.session.commit()
        return jsonify({'message': message, 'stars': stars}), 200

    @app.route('/api/recipes/<int:recipe_id>/rating/<int:user_id>', methods=['GET'])
    def get_user_rating(recipe_id, user_id):
        rating = Rating.query.filter_by(user_id=user_id, recipe_id=recipe_id).first()
        if rating:
            return jsonify({'stars': rating.stars}), 200
        return jsonify({'stars': 0}), 200

    @app.route('/api/recipes/<int:recipe_id>/average_rating', methods=['GET'])
    def get_average_rating(recipe_id):
        ratings = Rating.query.filter_by(recipe_id=recipe_id).all()
        if not ratings:
            return jsonify({'average': 0, 'count': 0}), 200
        
        avg = sum(r.stars for r in ratings) / len(ratings)
        return jsonify({'average': round(avg, 1), 'count': len(ratings)}), 200

    # ==================== ADMIN ====================
    
    @app.route('/api/admin/pending_approval_requests', methods=['GET'])
    def pending_approval_requests():
        pending = User.query.filter_by(role='Reader').all()
        
        return jsonify([{
            'request_id': u.id,
            'user_id': u.id,
            'username': u.username,
            'email': u.email,
            'phone': u.phone,
            'created_at': u.created_at.isoformat() if u.created_at else None,
            'status': 'pending'
        } for u in pending]), 200

    @app.route('/api/admin/pending_users', methods=['GET'])
    def pending_users():
        users = User.query.filter_by(role='Reader').all()
        
        return jsonify([{
            'user_id': u.id,
            'username': u.username,
            'email': u.email,
            'phone': u.phone,
            'created_at': u.created_at.isoformat() if u.created_at else None
        } for u in users]), 200

    @app.route('/api/admin/pending_recipes', methods=['GET'])
    def pending_recipes():
        recipes = Recipe.query.filter_by(is_public=True, is_approved=False).all()
        return jsonify([{
            'id': r.id,
            'title': r.title,
            'description': r.description,
            'image_path': r.image_path,
            'type': r.type,
            'difficulty': r.difficulty,
            'prep_time': r.prep_time,
            'uploader_name': r.uploader.username if r.uploader else "Unknown",
            'created_at': r.created_at.isoformat() if r.created_at else None
        } for r in recipes]), 200

    @app.route('/api/admin/all_users', methods=['GET'])
    def get_all_users():
        users = User.query.all()
        
        result = []
        for u in users:
            recipe_count = Recipe.query.filter_by(uploader_id=u.id).count()
            
            result.append({
                'user_id': u.id,
                'username': u.username,
                'email': u.email,
                'phone': u.phone,
                'role': u.role,
                'is_approved': u.is_approved_uploader,
                'is_blocked': (u.role == 'Blocked'),
                'created_at': u.created_at.isoformat() if u.created_at else None,
                'recipe_count': recipe_count
            })
        
        return jsonify(result), 200

    @app.route('/api/admin/approve_user/<int:target_user_id>', methods=['POST'])
    def approve_user(target_user_id):
        target_user = User.query.get_or_404(target_user_id)
        target_user.role = 'Uploader'
        target_user.is_approved_uploader = True
        db.session.commit()
        
        print(f"✅ User approved: {target_user.username}")
        
        return jsonify({
            'message': 'המשתמש אושר',
            'new_role': target_user.role
        }), 200

    @app.route('/api/admin/approve_uploader/<int:request_id>', methods=['POST'])
    def approve_uploader(request_id):
        user = User.query.get_or_404(request_id)
        user.role = 'Uploader'
        user.is_approved_uploader = True
        db.session.commit()
        
        print(f"✅ User approved as Uploader: {user.username}")
        
        return jsonify({
            'message': f'{user.username} אושר כמעלה תוכן',
            'new_role': 'Uploader'
        }), 200

    @app.route('/api/admin/reject_user/<int:target_user_id>', methods=['POST'])
    def reject_user(target_user_id):
        return jsonify({'message': 'נדחה'}), 200

    @app.route('/api/admin/reject_uploader/<int:request_id>', methods=['POST'])
    def reject_uploader(request_id):
        data = request.get_json() or {}
        reason = data.get('reason', '')
        
        user = User.query.get_or_404(request_id)
        
        print(f"❌ Uploader request rejected: {user.username}")
        if reason:
            print(f"   Reason: {reason}")
        
        return jsonify({
            'message': 'הבקשה נדחתה',
            'username': user.username
        }), 200

    @app.route('/api/admin/approve_recipe/<int:recipe_id>', methods=['POST'])
    def approve_recipe(recipe_id):
        recipe = Recipe.query.get_or_404(recipe_id)
        recipe.is_approved = True
        db.session.commit()
        
        print(f"✅ Recipe approved: {recipe.title}")
        
        return jsonify({'message': 'המתכון אושר'}), 200

    @app.route('/api/admin/reject_recipe/<int:recipe_id>', methods=['POST'])
    def reject_recipe(recipe_id):
        recipe = Recipe.query.get_or_404(recipe_id)
        recipe.is_public = False
        db.session.commit()
        return jsonify({'message': 'נדחה'}), 200

    @app.route('/api/admin/block_user/<int:user_id>', methods=['POST'])
    def block_user(user_id):
        user = User.query.get_or_404(user_id)
        
        if user.role == 'Admin':
            return jsonify({'message': 'לא ניתן לחסום מנהל'}), 403
        
        user.role = 'Blocked'
        db.session.commit()
        
        print(f"🚫 User blocked: {user.username}")
        
        return jsonify({'message': f'{user.username} נחסם'}), 200

    @app.route('/api/admin/unblock_user/<int:user_id>', methods=['POST'])
    def unblock_user(user_id):
        user = User.query.get_or_404(user_id)
        user.role = 'Reader'
        db.session.commit()
        
        print(f"✅ User unblocked: {user.username}")
        
        return jsonify({'message': f'{user.username} שוחרר'}), 200

    @app.route('/api/admin/delete_user/<int:user_id>', methods=['DELETE'])
    def delete_user_admin(user_id):
        user = User.query.get_or_404(user_id)
        
        if user.role == 'Admin':
            return jsonify({'message': 'לא ניתן למחוק מנהל'}), 403
        
        username = user.username
        
        Recipe.query.filter_by(uploader_id=user.id).delete()
        Favorite.query.filter_by(user_id=user.id).delete()
        Rating.query.filter_by(user_id=user.id).delete()
        Message.query.filter_by(sender_id=user.id).delete()
        Message.query.filter_by(receiver_id=user.id).delete()
        Reminder.query.filter_by(user_id=user.id).delete()
        
        db.session.delete(user)
        db.session.commit()
        
        print(f"🗑️ User deleted: {username}")
        
        return jsonify({'message': f'{username} נמחק לצמיתות'}), 200

    @app.route('/api/admin/send_message', methods=['POST'])
    def admin_send_message():
        data = request.get_json()
        user_id = data.get('user_id')
        subject = data.get('subject', 'הודעה ממנהל המערכת')
        content = data.get('content')
        
        if not user_id or not content:
            return jsonify({'message': 'חסרים פרטים'}), 400
        
        admin = User.query.filter_by(role='Admin').first()
        if not admin:
            return jsonify({'message': 'לא נמצא מנהל'}), 404
        
        message = Message(
            sender_id=admin.id,
            receiver_id=user_id,
            subject=subject,
            content=content
        )
        message.save()
        
        print(f"📧 Admin message sent to user #{user_id}")
        
        return jsonify({'message': 'ההודעה נשלחה'}), 200

    @app.route('/api/admin/send_newsletter', methods=['POST'])
    def admin_send_newsletter():
        data = request.get_json()
        subject = data.get('subject')
        content = data.get('content')
        
        if not subject or not content:
            return jsonify({'message': 'חסרים פרטים'}), 400
        
        subscribers = NewsletterSubscriber.query.filter_by(is_active=True).all()
        
        if not subscribers:
            return jsonify({'message': 'אין מנויים פעילים'}), 404
        
        print(f"📧 Sending newsletter to {len(subscribers)} subscribers")
        print(f"   Subject: {subject}")
        
        return jsonify({
            'message': f'הניוזלטר נשלח ל-{len(subscribers)} מנויים',
            'count': len(subscribers)
        }), 200

    @app.route('/api/admin/stats', methods=['GET'])
    def admin_stats():
        total_users = User.query.count()
        total_recipes = Recipe.query.count()
        approved_recipes = Recipe.query.filter_by(is_approved=True).count()
        pending_recipes = Recipe.query.filter_by(is_public=True, is_approved=False).count()
        pending_approval_requests = User.query.filter_by(role='Reader').count()
        
        return jsonify({
            'total_users': total_users,
            'total_recipes': total_recipes,
            'approved_recipes': approved_recipes,
            'pending_recipes': pending_recipes,
            'pending_approval_requests': pending_approval_requests,
            'recipes': {
                'total': total_recipes,
                'approved': approved_recipes,
                'pending': pending_recipes
            },
            'users': {
                'total': total_users,
                'admins': User.query.filter_by(role='Admin').count(),
                'uploaders': User.query.filter_by(role='Uploader').count(),
                'readers': User.query.filter_by(role='Reader').count()
            },
            'engagement': {
                'ratings': Rating.query.count(),
                'favorites': Favorite.query.count(),
                'messages': Message.query.count()
            }
        }), 200

    @app.route('/api/request_approval/<int:user_id>', methods=['POST'])
    def request_approval(user_id):
        user = User.query.get_or_404(user_id)
        
        if user.role == 'Admin':
            return jsonify({'message': 'אתה מנהל', 'status': 'already_admin'}), 200
        
        if user.role == 'Uploader' and user.is_approved_uploader:
            return jsonify({'message': 'אתה כבר מאושר', 'status': 'already_approved'}), 200
        
        print(f"📧 Approval request from: {user.username}")
        
        return jsonify({'message': 'הבקשה נשלחה למנהל', 'status': 'pending'}), 200

    # ==================== PASSWORD RESET ====================
    
    @app.route('/api/password/request_reset', methods=['POST'])
    def request_password_reset():
        data = request.get_json()
        phone = data.get('phone')
        
        if not phone:
            return jsonify({'message': 'חסר מספר טלפון'}), 400
        
        phone_clean = phone.replace('-', '').replace(' ', '')
        user = User.query.filter_by(phone=phone_clean).first()
        
        if not user:
            return jsonify({'message': 'אם המספר קיים, קוד נשלח', 'status': 'sent'}), 200
        
        code = str(random.randint(100000, 999999))
        expires_at = datetime.utcnow() + timedelta(minutes=15)
        
        old_codes = PasswordResetCode.query.filter_by(user_id=user.id, is_used=False).all()
        for old_code in old_codes:
            old_code.is_used = True
        
        reset_code = PasswordResetCode(
            user_id=user.id,
            code=code,
            phone=phone_clean,
            expires_at=expires_at
        )
        reset_code.save()
        
        print(f"🔐 Reset code for {user.username}: {code}")
        
        return jsonify({
            'message': 'קוד נשלח לטלפון',
            'status': 'sent',
            'debug_code': code
        }), 200

    @app.route('/api/password/verify_code', methods=['POST'])
    def verify_reset_code():
        data = request.get_json()
        phone = data.get('phone')
        code = data.get('code')
        
        if not phone or not code:
            return jsonify({'message': 'חסרים פרטים'}), 400
        
        phone_clean = phone.replace('-', '').replace(' ', '')
        
        reset_code = PasswordResetCode.query.filter_by(
            phone=phone_clean,
            code=code,
            is_used=False
        ).first()
        
        if not reset_code:
            return jsonify({'message': 'קוד לא תקין'}), 401
        
        if datetime.utcnow() > reset_code.expires_at:
            return jsonify({'message': 'הקוד פג תוקף'}), 401
        
        user = User.query.get(reset_code.user_id)
        
        return jsonify({
            'message': 'קוד אומת',
            'status': 'verified',
            'user_id': user.id,
            'username': user.username
        }), 200

    @app.route('/api/password/reset', methods=['POST'])
    def reset_password():
        data = request.get_json()
        phone = data.get('phone')
        code = data.get('code')
        new_password = data.get('new_password')
        
        if not phone or not code or not new_password:
            return jsonify({'message': 'חסרים פרטים'}), 400
        
        if len(new_password) < 6:
            return jsonify({'message': 'סיסמה חייבת 6+ תווים'}), 400
        
        phone_clean = phone.replace('-', '').replace(' ', '')
        
        reset_code = PasswordResetCode.query.filter_by(
            phone=phone_clean,
            code=code,
            is_used=False
        ).first()
        
        if not reset_code or datetime.utcnow() > reset_code.expires_at:
            return jsonify({'message': 'קוד לא תקין'}), 401
        
        user = User.query.get(reset_code.user_id)
        user.set_password(new_password)
        reset_code.is_used = True
        db.session.commit()
        
        return jsonify({'message': 'הסיסמה שונתה!', 'status': 'success'}), 200

    # ==================== TIPS & NEWSLETTER ====================
    
    @app.route('/api/tips/subscribe', methods=['POST'])
    @require_auth
    def subscribe_to_tips(user):
        if not user.email:
            return jsonify({'message': 'חסרה כתובת מייל'}), 400
        
        subscriber = NewsletterSubscriber.query.filter_by(email=user.email).first()
        
        if subscriber and subscriber.is_active:
            return jsonify({'message': 'כבר רשום', 'status': 'already_subscribed'}), 200
        
        if subscriber:
            subscriber.is_active = True
            db.session.commit()
            return jsonify({'message': 'הרשמה חודשה!', 'status': 'reactivated'}), 200
        
        new_subscriber = NewsletterSubscriber(email=user.email)
        new_subscriber.save()
        
        return jsonify({'message': 'נרשמת לטיפים!', 'status': 'subscribed'}), 201

    @app.route('/api/tips/send', methods=['POST'])
    @require_admin
    def send_tips_to_subscribers(user):
        data = request.get_json()
        subject = data.get('subject')
        content = data.get('content')
        tip_type = data.get('type', 'tip')
        
        if not subject or not content:
            return jsonify({'message': 'חסרים פרטים'}), 400
        
        subscribers = NewsletterSubscriber.query.filter_by(is_active=True).all()
        
        if not subscribers:
            return jsonify({'message': 'אין מנויים'}), 404
        
        print(f"💡 Sending {tip_type} to {len(subscribers)} subscribers")
        
        return jsonify({
            'message': f'הטיפ נשלח ל-{len(subscribers)} מנויים',
            'count': len(subscribers)
        }), 200

    @app.route('/api/tips/unsubscribe', methods=['POST'])
    @require_auth
    def unsubscribe_from_tips(user):
        if not user.email:
            return jsonify({'message': 'חסרה כתובת מייל'}), 400
        
        subscriber = NewsletterSubscriber.query.filter_by(email=user.email).first()
        
        if not subscriber or not subscriber.is_active:
            return jsonify({'message': 'לא רשום'}), 404
        
        subscriber.is_active = False
        db.session.commit()
        
        return jsonify({'message': 'הוסרת מהרשימה', 'status': 'unsubscribed'}), 200

    @app.route('/api/tips/status', methods=['GET'])
    @require_auth
    def check_tips_subscription(user):
        if not user.email:
            return jsonify({'is_subscribed': False}), 200
        
        subscriber = NewsletterSubscriber.query.filter_by(
            email=user.email,
            is_active=True
        ).first()
        
        return jsonify({
            'is_subscribed': subscriber is not None,
            'email': user.email
        }), 200

    # ==================== MESSAGES ====================
    
    @app.route('/api/messages/send', methods=['POST'])
    @require_auth
    def send_message(user):
        data = request.get_json()
        receiver_id = data.get('receiver_id')
        subject = data.get('subject')
        content = data.get('content')
        
        if not receiver_id or not subject or not content:
            return jsonify({'message': 'חסרים פרטים'}), 400
        
        receiver = User.query.get(receiver_id)
        if not receiver:
            return jsonify({'message': 'המשתמש לא נמצא'}), 404
        
        message = Message(
            sender_id=user.id,
            receiver_id=receiver_id,
            subject=subject,
            content=content
        )
        message.save()
        
        return jsonify({'message': 'ההודעה נשלחה'}), 201

    @app.route('/api/messages/to_admin', methods=['POST'])
    @require_auth
    def send_message_to_admin(user):
        data = request.get_json()
        subject = data.get('subject')
        content = data.get('content')
        
        if not subject or not content:
            return jsonify({'message': 'חסרים פרטים'}), 400
        
        admin = User.query.filter_by(role='Admin').first()
        if not admin:
            return jsonify({'message': 'לא נמצא מנהל'}), 404
        
        message = Message(
            sender_id=user.id,
            receiver_id=admin.id,
            subject=subject,
            content=content
        )
        message.save()
        
        return jsonify({'message': 'ההודעה נשלחה למנהל'}), 201

    @app.route('/api/messages/inbox/<int:user_id>', methods=['GET'])
    def get_inbox(user_id):
        messages = Message.query.filter_by(receiver_id=user_id).order_by(Message.created_at.desc()).all()
        
        return jsonify([{
            'id': m.id,
            'sender_id': m.sender_id,
            'sender_name': m.sender.username,
            'subject': m.subject,
            'content': m.content,
            'is_read': m.is_read,
            'created_at': m.created_at.isoformat()
        } for m in messages]), 200

    @app.route('/api/messages/sent/<int:user_id>', methods=['GET'])
    def get_sent_messages(user_id):
        messages = Message.query.filter_by(sender_id=user_id).order_by(Message.created_at.desc()).all()
        
        return jsonify([{
            'id': m.id,
            'receiver_id': m.receiver_id,
            'receiver_name': m.receiver.username,
            'subject': m.subject,
            'content': m.content,
            'created_at': m.created_at.isoformat()
        } for m in messages]), 200

    # ==================== REMINDERS ====================
    
    @app.route('/api/reminders/add', methods=['POST'])
    @require_auth
    def add_reminder(user):
        data = request.get_json()
        title = data.get('title')
        description = data.get('description', '')
        reminder_date = data.get('reminder_date')
        recipe_id = data.get('recipe_id')
        
        if not title or not reminder_date:
            return jsonify({'message': 'חסרים פרטים'}), 400
        
        try:
            reminder_datetime = datetime.fromisoformat(reminder_date)
        except ValueError:
            return jsonify({'message': 'תאריך לא תקין'}), 400
        
        reminder = Reminder(
            user_id=user.id,
            recipe_id=recipe_id,
            title=title,
            description=description,
            reminder_date=reminder_datetime
        )
        reminder.save()
        
        return jsonify({'message': 'התזכורת נוספה', 'reminder_id': reminder.id}), 201

    @app.route('/api/reminders/<int:user_id>', methods=['GET'])
    def get_reminders(user_id):
        reminders = Reminder.query.filter_by(user_id=user_id).order_by(Reminder.reminder_date.asc()).all()
        
        return jsonify([{
            'id': r.id,
            'title': r.title,
            'description': r.description,
            'reminder_date': r.reminder_date.isoformat(),
            'recipe_id': r.recipe_id,
            'is_completed': r.is_completed,
            'created_at': r.created_at.isoformat()
        } for r in reminders]), 200

    @app.route('/api/reminders/<int:reminder_id>/complete', methods=['POST'])
    @require_auth
    def complete_reminder(user, reminder_id):
        reminder = Reminder.query.get_or_404(reminder_id)
        
        if reminder.user_id != user.id:
            return jsonify({'message': 'אין הרשאה'}), 403
        
        reminder.is_completed = True
        db.session.commit()
        
        return jsonify({'message': 'התזכורת הושלמה'}), 200

    @app.route('/api/reminders/<int:reminder_id>', methods=['DELETE'])
    @require_auth
    def delete_reminder(user, reminder_id):
        reminder = Reminder.query.get_or_404(reminder_id)
        
        if reminder.user_id != user.id:
            return jsonify({'message': 'אין הרשאה'}), 403
        
        reminder.delete()
        
        return jsonify({'message': 'התזכורת נמחקה'}), 200

    # ==================== USER SETTINGS ====================
    
    @app.route('/api/user/change_password', methods=['POST'])
    @require_auth
    def change_password(user):
        data = request.get_json()
        old_password = data.get('old_password')
        new_password = data.get('new_password')
        
        if not old_password or not new_password:
            return jsonify({'message': 'חסרים פרטים'}), 400
        
        if not user.check_password(old_password):
            return jsonify({'message': 'הסיסמה הישנה שגויה'}), 401
        
        user.set_password(new_password)
        db.session.commit()
        
        return jsonify({'message': 'הסיסמה שונתה'}), 200

    @app.route('/api/user/update_profile', methods=['PUT'])
    @require_auth
    def update_profile(user):
        data = request.get_json()
        
        if 'email' in data:
            existing = User.query.filter_by(email=data['email']).first()
            if existing and existing.id != user.id:
                return jsonify({'message': 'המייל כבר קיים'}), 409
            user.email = data['email']
        
        if 'phone' in data:
            user.phone = data['phone']
        
        if 'address' in data:
            user.address = data['address']
        
        db.session.commit()
        
        return jsonify({
            'message': 'הפרופיל עודכן',
            'user': {
                'email': user.email,
                'phone': user.phone,
                'address': user.address
            }
        }), 200

    # ==================== MISC ====================
    
    @app.route('/api/search_smart', methods=['POST'])
    def search_smart():
        data = request.get_json()
        user_ingredients = set([ing.lower() for ing in data.get('ingredients', [])])
        results = []

        recipes = Recipe.query.filter_by(is_approved=True).all()
        for r in recipes:
            recipe_ing_names = {ing.name.lower() for ing in r.ingredients}
            if not recipe_ing_names:
                continue

            common = user_ingredients & recipe_ing_names
            score = (len(common) / len(recipe_ing_names)) * 100
            
            if score >= 50:
                results.append({
                    'id': r.id,
                    'title': r.title,
                    'match_score': round(score, 2),
                    'image_path': r.image_path,
                    'type': r.type,
                    'category': r.category,
                    'prep_time': r.prep_time,
                    'difficulty': r.difficulty,
                    'missing_ingredients': len(recipe_ing_names - user_ingredients)
                })

        return jsonify(sorted(results, key=lambda x: x['match_score'], reverse=True)), 200

    @app.route('/api/newsletter', methods=['POST'])
    def newsletter():
        data = request.get_json()
        email = data.get('email')
        print(f"📧 Newsletter: {email}")
        return jsonify({'message': 'תודה!'}), 200

    @app.route('/uploads/<filename>')
    def uploaded_file(filename):
        return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

    @app.route('/api/user/<int:user_id>/status', methods=['GET'])
    def get_user_status(user_id):
        user = User.query.get_or_404(user_id)
        can_upload = (user.role == 'Admin') or (user.role == 'Uploader' and user.is_approved_uploader)
        
        return jsonify({
            'user_id': user.id,
            'username': user.username,
            'role': user.role,
            'is_approved': user.is_approved_uploader,
            'can_upload': can_upload,
            'is_admin': user.role == 'Admin'
        }), 200

    return app

app = create_app()

if __name__ == '__main__':
    print("🚀 Starting Flask server...")
    print("📍 http://127.0.0.1:5000")
    print("=" * 50)
    app.run(debug=True, port=5000, host='0.0.0.0')