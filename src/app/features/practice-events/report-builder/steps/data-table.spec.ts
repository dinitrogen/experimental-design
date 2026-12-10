import { TestBed } from '@angular/core/testing';
import { Timestamp } from '@angular/fire/firestore';
import { AiDataService } from '../../../../core/services/ai-data.service';
import { ReportSubmission } from '../../../../core/models/submission.model';
import { DataTableStepComponent } from './data-table';

describe('DataTableStepComponent', () => {
  it('persists generated observations and prevents accidental repeat generation', async () => {
    const generateData = vi.fn(async () => ({
      dataTable: [{
        ivValue: '10',
        trial1: 1.1,
        trial2: 1.2,
        trial3: 1.3,
        trial4: null,
        trial5: null,
        mean: null,
      }],
      notes: 'Setup: Clear setup details.\nProcedure: Visible procedure details.\nResults: Distinct result details.',
    }));
    await TestBed.configureTestingModule({
      imports: [DataTableStepComponent],
      providers: [{ provide: AiDataService, useValue: { generateData } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(DataTableStepComponent);
    fixture.componentRef.setInput('independentVar', 'Height (cm)');
    fixture.componentRef.setInput('dependentVar', 'Distance (cm)');
    fixture.componentRef.setInput('dataTable', [{
      ivValue: '10',
      trial1: null,
      trial2: null,
      trial3: null,
      trial4: null,
      trial5: null,
      mean: null,
    }]);
    const changes: Partial<ReportSubmission>[] = [];
    fixture.componentInstance.changed.subscribe((change) => changes.push(change));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.ai-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(generateData).toHaveBeenCalledOnce();
    expect(changes.at(-1)?.aiDataGeneratedAt).toBeInstanceOf(Timestamp);
    expect(changes.at(-1)?.aiGenerationNotes).toContain('Setup:');

    fixture.componentRef.setInput('aiDataGeneratedAt', changes.at(-1)?.aiDataGeneratedAt);
    fixture.componentRef.setInput('aiGenerationNotes', changes.at(-1)?.aiGenerationNotes);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.ai-btn') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Sample Data Generated');
    expect(fixture.nativeElement.textContent).toContain('Qualitative observation details');
    fixture.destroy();
  });
});
