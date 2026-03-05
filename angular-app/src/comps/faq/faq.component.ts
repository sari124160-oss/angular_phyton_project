import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-faq',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './faq.component.html',
  styleUrls: ['./faq.component.css']
})
export class FaqComponent {
  faqs = [
    {
      question: 'איך אני יכול להפוך למעלה מתכונים מאושר?',
      answer: 'לאחר ההרשמה, עליך להיכנס לפרופיל האישי וללחוץ על "בקש אישור העלאה". מנהל המערכת יבחן את בקשתך ויאשר אותה בהקדם.',
      open: false
    },
    {
      question: 'האם האתר מתאים גם לטבעונים?',
      answer: 'בהחלט! בחיפוש החכם ובגלריה ניתן לסנן מתכונים לפי קטגוריית "פרווה" ולמצוא מגוון רחב של מתכונים ללא מוצרים מהחי.',
      open: false
    },
    {
      question: 'מהו החיפוש החכם?',
      answer: 'החיפוש החכם מאפשר לך להזין את המצרכים שיש לך בבית כרגע, והאלגוריתם שלנו ימצא עבורך את המתכונים שהכי מתאימים למה שזמין לך.',
      open: false
    },
    {
      question: 'האם ניתן לערוך מתכון לאחר הפרסום?',
      answer: 'כרגע האפשרות פתוחה למנהלי מערכת בלבד. אם ברצונך לבצע שינוי דחוף במתכון שהעלית, ניתן לפנות אלינו דרך טופס צור קשר.',
      open: false
    }
  ];

  toggleFaq(index: number) {
    this.faqs[index].open = !this.faqs[index].open;
  }
}