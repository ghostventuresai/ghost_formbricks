import "server-only";
import type { TFunction } from "i18next";
import { z } from "zod";
import { logger } from "@formbricks/logger";
import type { TSurveyStyling } from "@formbricks/types/surveys/types";
import { ZSurveyType } from "@formbricks/types/surveys/types";
import type { TTemplate } from "@formbricks/types/templates";
import { ZUserLocale } from "@formbricks/types/user";
import { replacePresetPlaceholders as replaceXMTemplatePlaceholders } from "@/app/(app)/(onboarding)/workspaces/[workspaceId]/xm-templates/lib/utils";
import { getXMTemplateById } from "@/app/(app)/(onboarding)/workspaces/[workspaceId]/xm-templates/lib/xm-templates";
import { requireV3WorkspaceAccess } from "@/app/api/v3/lib/auth";
import { problemBadRequest, problemInternalError } from "@/app/api/v3/lib/response";
import type { TV3AuditLog, TV3Authentication } from "@/app/api/v3/lib/types";
import { getDefaultSurveyPreset } from "@/app/lib/survey-builder";
import { CUSTOM_SURVEY_TEMPLATE_ID, getTemplateById } from "@/app/lib/templates";
import { replacePresetPlaceholders } from "@/lib/utils/templates";
import { getWorkspace } from "@/lib/workspace/service";
import { getTranslate } from "@/lingodotdev/server";
import { buildV3SurveyCreatePayloadFromTemplate } from "@/modules/survey/components/template-list/lib/template-to-v3";
import { createV3SurveyResponse } from "../../lib/operations";
import { ZV3CreateSurveyBody } from "../../schemas";

export const ZV3TrustedTemplateCreateBody = z.object({
  workspaceId: z.cuid2(),
  templateId: z.string().trim().min(1),
  source: z.enum(["catalog", "custom", "xm"]),
  surveyType: ZSurveyType,
  defaultLanguage: ZUserLocale,
});

type TTrustedTemplateCreateBody = z.infer<typeof ZV3TrustedTemplateCreateBody>;
type TCreatedFrom = "blank" | "template" | "xm-template";

type TResolvedTemplate = {
  template: TTemplate;
  createdFrom: TCreatedFrom;
  styling?: TSurveyStyling;
};

function createXMTemplateWrapper(
  template: NonNullable<ReturnType<typeof getXMTemplateById>>,
  t: TFunction
): TTemplate {
  const defaultPreset = getDefaultSurveyPreset(t);

  return {
    id: template.id,
    name: template.name,
    description: "",
    preset: {
      ...defaultPreset,
      name: template.name,
      blocks: template.blocks,
      endings: template.endings,
    },
  };
}

async function resolveTrustedTemplate(body: TTrustedTemplateCreateBody): Promise<TResolvedTemplate | null> {
  const [workspace, t] = await Promise.all([
    getWorkspace(body.workspaceId),
    getTranslate(body.defaultLanguage),
  ]);

  if (!workspace) {
    return null;
  }

  if (body.source === "xm") {
    const xmTemplate = getXMTemplateById(body.templateId, t);
    if (!xmTemplate) {
      return null;
    }

    const template = replaceXMTemplatePlaceholders(xmTemplate, workspace);
    return {
      template: createXMTemplateWrapper(template, t),
      createdFrom: "xm-template",
      styling: template.styling,
    };
  }

  if (body.source === "custom" && body.templateId !== CUSTOM_SURVEY_TEMPLATE_ID) {
    return null;
  }

  if (body.source === "catalog" && body.templateId === CUSTOM_SURVEY_TEMPLATE_ID) {
    return null;
  }

  const template = getTemplateById(body.templateId, t);
  if (!template) {
    return null;
  }

  return {
    template: replacePresetPlaceholders(template, workspace),
    createdFrom: body.source === "custom" ? "blank" : "template",
  };
}

export async function createTrustedTemplateSurveyResponse({
  body,
  authentication,
  requestId,
  instance,
  auditLog,
}: {
  body: TTrustedTemplateCreateBody;
  authentication: TV3Authentication;
  requestId: string;
  instance: string;
  auditLog?: TV3AuditLog;
}): Promise<Response> {
  const log = logger.withContext({ requestId, workspaceId: body.workspaceId, templateId: body.templateId });

  try {
    const authResult = await requireV3WorkspaceAccess(
      authentication,
      body.workspaceId,
      "readWrite",
      requestId,
      instance
    );
    if (authResult instanceof Response) {
      return authResult;
    }

    const resolvedTemplate = await resolveTrustedTemplate({
      ...body,
      workspaceId: authResult.workspaceId,
    });
    if (!resolvedTemplate) {
      return problemBadRequest(requestId, "Template not found", {
        invalid_params: [{ name: "templateId", reason: "Unknown template for the requested source" }],
        instance,
      });
    }

    const createBody = ZV3CreateSurveyBody.parse(
      buildV3SurveyCreatePayloadFromTemplate({
        template: resolvedTemplate.template,
        workspaceId: authResult.workspaceId,
        surveyType: body.surveyType,
        defaultLanguage: body.defaultLanguage,
      })
    );

    return await createV3SurveyResponse({
      body: createBody,
      authentication,
      requestId,
      instance,
      auditLog,
      authResult,
      createdFrom: resolvedTemplate.createdFrom,
      createOptions: {
        skipExternalUrlPermissionCheck: true,
        surveyCreateInputOverrides: resolvedTemplate.styling
          ? { styling: resolvedTemplate.styling }
          : undefined,
      },
    });
  } catch (error) {
    log.error({ error, statusCode: 500 }, "Trusted template survey create unexpected error");
    return problemInternalError(requestId, "An unexpected error occurred.", instance);
  }
}
