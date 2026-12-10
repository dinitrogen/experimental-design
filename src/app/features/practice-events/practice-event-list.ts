import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../core/services/auth.service';
import { ResourceService } from '../../core/services/resource.service';
import { SubmissionService } from '../../core/services/submission.service';
import { ReportSubmission } from '../../core/models/submission.model';

type EventProgress = 'in-progress' | 'submitted';

@Component({
  selector: 'app-practice-event-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatSlideToggleModule, MatTooltipModule],
  template: `
    <div class="content-container">
      <h1 class="page-title">Practice Events</h1>
      <p class="subtitle">
        Simulated experimental design events. Read the prompt, plan your experiment,
        and practice writing a full competition report.
      </p>

      @if (loaded()) {
      <div class="card-grid">
        @for (event of practiceEvents(); track event.id) {
          <mat-card [class.hidden-guide]="isCoach() && isHidden(event.id)">
            <mat-card-header>
              <mat-icon mat-card-avatar>science</mat-icon>
              <mat-card-title>{{ event.title }}</mat-card-title>
            </mat-card-header>
            <mat-card-content>
              <p>{{ event.summary }}</p>
              @let progress = progressFor(event.slug);
              @if (progress) {
                <span class="progress-badge" [class.progress-submitted]="progress === 'submitted'">
                  <mat-icon>{{ progress === 'submitted' ? 'check_circle' : 'edit_note' }}</mat-icon>
                  {{ progress === 'submitted' ? 'Submitted' : 'In progress' }}
                </span>
              }
              @for (assignment of assignmentsFor(event.slug); track assignment.id; let index = $index) {
                <div class="team-assignment">
                  <div class="assignment-heading">
                    <mat-icon>groups</mat-icon>
                    <strong>Assigned Team {{ index + 1 }}</strong>
                    <span class="assignment-status">{{ assignmentStatus(assignment) }}</span>
                  </div>
                  <p><span class="assignment-label">Teammates:</span> {{ teammateNames(assignment) }}</p>
                  <a
                    mat-button
                    [routerLink]="['/practice-events', event.slug, 'report']"
                    [queryParams]="{ teamSubmissionId: assignment.id }"
                  >
                    {{ assignment.status === 'draft' ? 'Open Team Event' : 'View Team Report' }}
                  </a>
                </div>
              }
            </mat-card-content>

            <mat-card-actions>
              <a mat-button [routerLink]="['/practice-events', event.slug]">
                View Event
              </a>
              @if (isCoach()) {
                <mat-slide-toggle
                  [checked]="!isHidden(event.id)"
                  (change)="toggleVisibility(event.id)"
                  matTooltip="Toggle student visibility"
                  aria-label="Toggle student visibility"
                  class="visibility-toggle"
                >
                  Visible
                </mat-slide-toggle>
              }
            </mat-card-actions>
          </mat-card>
        }
      </div>
      }
    </div>
  `,
  styles: `
    .subtitle {
      color: #666;
      margin-bottom: 24px;
      line-height: 1.5;
    }

    .visibility-toggle {
      margin-left: auto;
      font-size: 13px;
    }

    mat-card-actions {
      display: flex;
      align-items: center;
    }

    .hidden-guide {
      opacity: 0.5;
    }

    .progress-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: #6d4c00;
      font-size: 14px;
      margin-top: 8px;
    }

    .progress-badge.progress-submitted {
      color: #2e7d32;
    }

    .team-assignment {
      margin-top: 16px;
      padding: 12px;
      border: 1px solid var(--mat-sys-outline-variant, #ddd);
      border-radius: 8px;
      background: var(--mat-sys-surface-container-low, #fafafa);
    }

    .team-assignment p {
      margin: 8px 0 4px;
    }

    .assignment-heading {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .assignment-heading mat-icon {
      color: #1565c0;
    }

    .assignment-status,
    .assignment-label {
      color: #555;
      font-size: 13px;
    }

    .assignment-status {
      margin-left: auto;
    }
  `,
})
export class PracticeEventListComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly resourceService = inject(ResourceService);
  private readonly submissionService = inject(SubmissionService);

  protected readonly isCoach = this.authService.isCoach;
  protected readonly loaded = this.resourceService.hiddenGuidesLoaded;
  private readonly progressByEvent = signal<Map<string, EventProgress>>(new Map());
  private readonly submissions = signal<ReportSubmission[]>([]);
  private readonly teamAssignmentsByEvent = computed(() => {
    const result = new Map<string, ReportSubmission[]>();
    for (const submission of this.submissions()) {
      if (!submission.teamMemberUids?.length || !submission.id) continue;
      const assignments = result.get(submission.practiceEventId) ?? [];
      assignments.push(submission);
      result.set(submission.practiceEventId, assignments);
    }
    return result;
  });

  protected readonly practiceEvents = computed(() => {
    const all = this.resourceService.getGuidesByCategory('practice-events');
    if (this.isCoach()) {
      return all;
    }
    const hidden = this.resourceService.hiddenGuideIds();
    const assigned = this.teamAssignmentsByEvent();
    return all.filter((guide) =>
      (!guide.coachOnly && !hidden.has(guide.id)) || assigned.has(guide.slug)
    );
  });

  async ngOnInit(): Promise<void> {
    await this.resourceService.loadHiddenGuides();
    if (!this.isCoach()) {
      await this.loadProgress();
    }
  }

  protected progressFor(slug: string): EventProgress | undefined {
    return this.progressByEvent().get(slug);
  }

  protected assignmentsFor(slug: string): ReportSubmission[] {
    return this.teamAssignmentsByEvent().get(slug) ?? [];
  }

  protected teammateNames(submission: ReportSubmission): string {
    const currentUid = this.authService.user()?.uid;
    const names = (submission.teamMemberUids ?? []).flatMap((uid, index) =>
      uid !== currentUid && submission.teamMemberNames?.[index]
        ? [submission.teamMemberNames[index]]
        : [],
    );
    return names.length > 0 ? names.join(', ') : 'No teammates listed';
  }

  protected assignmentStatus(submission: ReportSubmission): string {
    if (submission.status === 'draft') {
      return submission.timerStartedAt ? 'In progress' : 'Assigned';
    }
    return submission.status === 'reviewed' ? 'Reviewed' : 'Submitted';
  }

  /** Each event's practiceEventId is its slug. A submitted report outranks a draft. */
  private async loadProgress(): Promise<void> {
    try {
      const submissions = await this.submissionService.getMySubmissions();
      this.submissions.set(submissions);
      const map = new Map<string, EventProgress>();
      for (const s of submissions) {
        if (s.status === 'draft') {
          if (!map.has(s.practiceEventId)) map.set(s.practiceEventId, 'in-progress');
        } else {
          map.set(s.practiceEventId, 'submitted');
        }
      }
      this.progressByEvent.set(map);
    } catch (error) {
      console.error('Failed to load practice event progress', error);
    }
  }

  protected isHidden(guideId: string): boolean {
    return this.resourceService.hiddenGuideIds().has(guideId);
  }

  protected async toggleVisibility(guideId: string): Promise<void> {
    await this.resourceService.toggleGuideVisibility(guideId);
  }
}
