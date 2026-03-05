import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditeRecipeComponent } from './edite-recipe.component';

describe('EditeRecipeComponent', () => {
  let component: EditeRecipeComponent;
  let fixture: ComponentFixture<EditeRecipeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditeRecipeComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EditeRecipeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
