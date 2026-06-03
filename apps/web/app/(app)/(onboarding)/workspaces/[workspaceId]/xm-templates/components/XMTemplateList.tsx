"use client";

import { ActivityIcon, ShoppingCartIcon, SmileIcon, StarIcon, ThumbsUpIcon, UsersIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { TTemplate } from "@formbricks/types/templates";
import type { TUserLocale } from "@formbricks/types/user";
import { OnboardingOptionsContainer } from "@/app/(app)/(onboarding)/organizations/components/OnboardingOptionsContainer";
import { getXMTemplates } from "@/app/(app)/(onboarding)/workspaces/[workspaceId]/xm-templates/lib/xm-templates";
import { getDefaultSurveyPreset } from "@/app/lib/survey-builder";
import { getV3ApiErrorMessage } from "@/modules/api/lib/v3-client";
import { createSurveyFromTemplate } from "@/modules/survey/components/template-list/lib/v3-template-client";

interface XMTemplateListProps {
  workspaceId: string;
  defaultLanguage: TUserLocale;
}

export const XMTemplateList = ({ workspaceId, defaultLanguage }: Readonly<XMTemplateListProps>) => {
  const [activeTemplateId, setActiveTemplateId] = useState<number | null>(null);
  const { t } = useTranslation();
  const router = useRouter();

  const createSurvey = async (template: TTemplate) => {
    try {
      const survey = await createSurveyFromTemplate({
        template,
        workspaceId,
        surveyType: "link",
        defaultLanguage,
      });

      router.push(`/workspaces/${workspaceId}/surveys/${survey.id}/edit?mode=cx`);
    } catch (error) {
      toast.error(getV3ApiErrorMessage(error, t("common.something_went_wrong_please_try_again")));
    } finally {
      setActiveTemplateId(null);
    }
  };

  const getTemplate = (templateIdx: number): TTemplate => {
    const templates = getXMTemplates(t);
    const template = templates[templateIdx];

    if (!template) {
      throw new Error(`XM template at index ${templateIdx} is not available`);
    }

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
  };

  const handleTemplateClick = (templateIdx: number) => {
    setActiveTemplateId(templateIdx);

    try {
      void createSurvey(getTemplate(templateIdx));
    } catch {
      setActiveTemplateId(null);
      toast.error(t("common.something_went_wrong_please_try_again"));
    }
  };

  const XMTemplateOptions = [
    {
      title: t("workspace.xm-templates.nps"),
      description: t("workspace.xm-templates.nps_description"),
      icon: ShoppingCartIcon,
      onClick: () => handleTemplateClick(0),
      isLoading: activeTemplateId === 0,
    },
    {
      title: t("workspace.xm-templates.five_star_rating"),
      description: t("workspace.xm-templates.five_star_rating_description"),
      icon: StarIcon,
      onClick: () => handleTemplateClick(1),
      isLoading: activeTemplateId === 1,
    },
    {
      title: t("workspace.xm-templates.csat"),
      description: t("workspace.xm-templates.csat_description"),
      icon: ThumbsUpIcon,
      onClick: () => handleTemplateClick(2),
      isLoading: activeTemplateId === 2,
    },
    {
      title: t("workspace.xm-templates.ces"),
      description: t("workspace.xm-templates.ces_description"),
      icon: ActivityIcon,
      onClick: () => handleTemplateClick(3),
      isLoading: activeTemplateId === 3,
    },
    {
      title: t("workspace.xm-templates.smileys"),
      description: t("workspace.xm-templates.smileys_description"),
      icon: SmileIcon,
      onClick: () => handleTemplateClick(4),
      isLoading: activeTemplateId === 4,
    },
    {
      title: t("workspace.xm-templates.enps"),
      description: t("workspace.xm-templates.enps_description"),
      icon: UsersIcon,
      onClick: () => handleTemplateClick(5),
      isLoading: activeTemplateId === 5,
    },
  ];

  return <OnboardingOptionsContainer options={XMTemplateOptions} />;
};
