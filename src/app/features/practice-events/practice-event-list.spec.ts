import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Timestamp } from '@angular/fire/firestore';
import { Resource } from '../../core/models/resource.model';
import { ReportSubmission } from '../../core/models/submission.model';
import { AuthService } from '../../core/services/auth.service';
import { ResourceService } from '../../core/services/resource.service';
import { SubmissionService } from '../../core/services/submission.service';
import { PracticeEventListComponent } from './practice-event-list';

describe('PracticeEventListComponent', () => {
  it('shows every team assignment for the same event with distinct teammate links', async () => {
    const event: Resource = {
      id: 'practice-event-1',
      title: 'Practice Event',
      slug: 'practice-event',
      category: 'practice-events',
      order: 1,
      summary: 'A practice event',
      fileName: 'practice-event.md',
      coachOnly: false,
    };
    const now = Timestamp.now();
    const submission = (id: string, names: string[]): ReportSubmission => ({
      id,
      studentUid: '',
      practiceEventId: event.slug,
      status: 'draft',
      teamMemberUids: ['student-1', `teammate-${id}`],
      teamMemberNames: ['Current Student', ...names],
      createdAt: now,
      updatedAt: now,
    } as ReportSubmission);

    await TestBed.configureTestingModule({
      imports: [PracticeEventListComponent],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            isCoach: signal(false),
            user: signal({ uid: 'student-1', displayName: 'Current Student' }),
          },
        },
        {
          provide: ResourceService,
          useValue: {
            hiddenGuidesLoaded: signal(true),
            hiddenGuideIds: signal(new Set([event.id])),
            getGuidesByCategory: () => [event],
            loadHiddenGuides: async () => {},
          },
        },
        {
          provide: SubmissionService,
          useValue: {
            getMySubmissions: async () => [
              submission('assignment-1', ['First Teammate']),
              submission('assignment-2', ['Second Teammate']),
            ],
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PracticeEventListComponent);
    fixture.detectChanges();
    await fixture.componentInstance.ngOnInit();
    await fixture.whenStable();
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.textContent).toContain('Assigned Team 1');
    expect(page.textContent).toContain('Assigned Team 2');
    expect(page.textContent).toContain('First Teammate');
    expect(page.textContent).toContain('Second Teammate');
    const links = [...page.querySelectorAll<HTMLAnchorElement>('a')];
    expect(links.some((link) => link.href.includes('teamSubmissionId=assignment-1'))).toBe(true);
    expect(links.some((link) => link.href.includes('teamSubmissionId=assignment-2'))).toBe(true);
    fixture.destroy();
  });
});
