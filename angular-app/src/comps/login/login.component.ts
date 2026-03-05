import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../auth.service';
import { Router } from '@angular/router';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-login-register',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginRegisterComponent implements OnInit {
  showLogin = true;
  showPassword = false;

  // שדות התחברות
  login_username = '';
  login_password = '';
  login_message = '';
  login_isSuccess = false;

  // שדות הרשמה
  reg_username = '';
  reg_email = '';
  reg_phone = '';
  reg_address = '';
  reg_password = '';
  reg_confirmPassword = '';
  reg_message = '';
  reg_isSuccess = false;

  // שגיאות וולידציה
  reg_usernameError = '';
  reg_emailError = '';
  reg_phoneError = '';
  reg_passwordError = '';
  reg_confirmPasswordError = '';

  constructor(private authService: AuthService, private router: Router) { }

  ngOnInit(): void {
    window.scrollTo(0, 0);
    if (this.authService.isLoggedIn()) {
      this.router.navigate(['/home']);
    }
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  switchToRegister(): void {
    this.showLogin = false;
    this.clearMessages();
  }

  switchToLogin(): void {
    this.showLogin = true;
    this.clearMessages();
  }

  clearMessages(): void {
    this.login_message = '';
    this.reg_message = '';
    this.reg_usernameError = '';
    this.reg_emailError = '';
    this.reg_phoneError = '';
    this.reg_passwordError = '';
    this.reg_confirmPasswordError = '';
  }

  // --- וולידציות ---
  validateUsername(): void {
    this.reg_usernameError = this.reg_username.length < 3 ? 'שם משתמש חייב להכיל לפחות 3 תווים' : '';
  }

  validateEmail(): void {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    this.reg_emailError = !emailRegex.test(this.reg_email) ? 'כתובת אימייל לא תקינה' : '';
  }

  validatePhone(): void {
    this.reg_phoneError = !/^0\d{8,9}$/.test(this.reg_phone.replace(/[-\s]/g, '')) ? 'מספר טלפון לא תקין' : '';
  }

  validatePassword(): void {
    this.reg_passwordError = this.reg_password.length < 6 ? 'סיסמה חייבת להכיל לפחות 6 תווים' : '';
  }

  validateConfirmPassword(): void {
    this.reg_confirmPasswordError = this.reg_password !== this.reg_confirmPassword ? 'הסיסמאות אינן תואמות' : '';
  }

  // --- התחברות ---
  onLogin(): void {
    if (!this.login_username || !this.login_password) {
      Swal.fire({ 
        icon: 'warning', 
        title: 'שדות חסרים', 
        text: 'מלא/י שם משתמש וסיסמה',
        confirmButtonColor: '#d4a574'
      });
      return;
    }

    this.authService.login(this.login_username, this.login_password).subscribe({
      next: (res) => {
        console.log('✅ Login response:', res);
        
        // שמירת המשתמש
        localStorage.setItem('currentUser', JSON.stringify(res));
        
        this.login_isSuccess = true;
        
        // הצגת הודעה ומעבר ישיר
        Swal.fire({ 
          icon: 'success', 
          title: `ברוך הבא ${res.username}!`,
          timer: 1000, 
          showConfirmButton: false 
        });
        
        // מעבר לדף הבית ללא reload
        setTimeout(() => {
          this.router.navigate(['/home']);
        }, 1000);
      },
      error: (err) => {
        console.error('❌ Login error:', err);
        this.login_isSuccess = false;
        this.login_message = err.error?.message || 'שם משתמש או סיסמה שגויים';
        
        Swal.fire({ 
          icon: 'error', 
          title: 'שגיאה בהתחברות', 
          text: this.login_message,
          confirmButtonColor: '#d4a574'
        });
      }
    });
  }

  // --- הרשמה ---
  onRegister(): void {
    this.validateUsername();
    this.validateEmail();
    this.validatePhone();
    this.validatePassword();
    this.validateConfirmPassword();

    if (this.reg_usernameError || this.reg_emailError || this.reg_phoneError || 
        this.reg_passwordError || this.reg_confirmPasswordError) {
      Swal.fire({ 
        icon: 'error', 
        title: 'טופס לא תקין', 
        text: 'תקנ/י את השגיאות בשדות',
        confirmButtonColor: '#d4a574'
      });
      return;
    }

    this.authService.register(
      this.reg_username, 
      this.reg_password, 
      this.reg_email, 
      this.reg_phone, 
      this.reg_address
    ).subscribe({
      next: (res) => {
        console.log('✅ Registration response:', res);
        this.reg_isSuccess = true;
        this.reg_message = res.message;
        
        Swal.fire({ 
          icon: 'success', 
          title: 'נרשמת בהצלחה!', 
          text: 'כעת ניתן להתחבר',
          timer: 2000,
          showConfirmButton: false,
          confirmButtonColor: '#d4a574'
        });
        
        // העברת שם המשתמש לטופס התחברות
        this.login_username = this.reg_username;
        this.login_password = '';
        
        // איפוס טופס הרשמה
        this.reg_username = '';
        this.reg_email = '';
        this.reg_phone = '';
        this.reg_address = '';
        this.reg_password = '';
        this.reg_confirmPassword = '';
        
        // מעבר לטופס התחברות
        setTimeout(() => this.switchToLogin(), 2000);
      },
      error: (err) => {
        console.error('❌ Registration error:', err);
        this.reg_isSuccess = false;
        this.reg_message = err.error?.message || 'שגיאה בתקשורת עם השרת';
        
        Swal.fire({ 
          icon: 'error', 
          title: 'שגיאה בהרשמה', 
          text: this.reg_message,
          confirmButtonColor: '#d4a574'
        });
      }
    });
  }
}